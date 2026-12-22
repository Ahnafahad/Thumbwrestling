import { mulberry32 } from './hash.ts';
import { verifyReplay } from './replay.ts';
import { RollbackSession } from './session.ts';
import type { FrameInput, SimLike } from './simlike.ts';
import { NO_INPUT } from './simlike.ts';
import { createLossyPair, VirtualClock, type NetworkConditions } from './transport.ts';

/**
 * Bible §16.3 netcode harness: two headless peers over the seeded lossy transport, on virtual time.
 * Each bout draws RTT 20–200 ms, jitter 0–40 ms, loss 0–5%, a clock drift of ±0.2% per peer and a
 * start offset of 0–50 ms. A bout passes when both peers finish, agree on the outcome and the
 * confirmed inputs, every exchanged checksum matched, and an offline re-simulation of the replay
 * reproduces the live final checksum.
 */

export interface BoutReport {
  seed: number;
  conditions: NetworkConditions;
  ok: boolean;
  failure?: string;
  frames: number;
  winner: number;
  /** Combined over both peers. */
  rollbackHistogram: number[];
  framesResimulated: number;
  stallTicks: number;
  syncSkips: number;
  maxPredicted: number;
  checksumsCompared: number;
  finalDelays: [number, number];
  rttMeasured: number;
  packetsSent: number;
  bytesSent: number;
  ticks: number;
  /** Virtual time from first tick to both peers finished (ms). */
  durationMs: number;
}

export type InputSource = (frame: number, rand: () => number) => FrameInput;

export interface BoutOptions<S> {
  sim: SimLike<S>;
  seed: number;
  conditions?: NetworkConditions;
  /** Produces each peer's local input per tick. Default: sparse random valid gestures. */
  inputs?: [InputSource, InputSource];
  maxRollback?: number;
  /** Fault injection for tests: corrupts player 2's sim from this frame on. */
  corruptP2AtFrame?: number;
}

const FRAME_MS = 1000 / 60;

export function randomConditions(rand: () => number): NetworkConditions {
  return { rttMs: 20 + rand() * 180, jitterMs: rand() * 40, loss: rand() * 0.05 };
}

/** ~1 gesture per 12 frames; bytes follow the §5.2 layout with dir 1..4. */
export const sparseRandomInputs: InputSource = (_frame, rand) => {
  if (rand() >= 1 / 12) return NO_INPUT;
  const dir = 1 + Math.floor(rand() * 4);
  const tier = rand() < 0.5 ? 1 : 0;
  const level = Math.floor(rand() * 8);
  const tap = rand() < 0.1 ? 1 : 0;
  return (dir << 5) | (tier << 4) | (level << 1) | tap;
};

export function runBout<S>(opts: BoutOptions<S>): BoutReport {
  const rand = mulberry32(opts.seed);
  const conditions = opts.conditions ?? randomConditions(rand);
  const clock = new VirtualClock(0);
  const link = createLossyPair(conditions, clock, (opts.seed ^ 0x9e3779b9) >>> 0);
  const params = { seed: opts.seed, styleP1: 0, styleP2: 0, bout: 0 };

  const simB: SimLike<S> =
    opts.corruptP2AtFrame === undefined ? opts.sim : corruptingSim(opts.sim, opts.corruptP2AtFrame);
  const peers = [
    new RollbackSession({ sim: opts.sim, params, localPlayer: 1, transport: link.a, clock, maxRollback: opts.maxRollback }),
    new RollbackSession({ sim: simB, params, localPlayer: 2, transport: link.b, clock, maxRollback: opts.maxRollback }),
  ] as const;
  const src = opts.inputs ?? [sparseRandomInputs, sparseRandomInputs];
  const inputRand = [mulberry32(opts.seed * 31 + 1), mulberry32(opts.seed * 31 + 2)];
  const period = [FRAME_MS * (1 + (rand() - 0.5) * 0.004), FRAME_MS * (1 + (rand() - 0.5) * 0.004)];
  const next = [0, rand() * 50];

  const limitMs = opts.sim.maxFrames * FRAME_MS * 4 + 10_000;
  let ticks = 0;
  const terminal = (s: string) => s === 'finished' || s === 'desynced' || s === 'disconnected';
  while (!(terminal(peers[0].status) && terminal(peers[1].status))) {
    const i = next[0]! <= next[1]! ? 0 : 1;
    clock.set(next[i]!);
    if (clock.now() > limitMs) break;
    const peer = peers[i]!;
    peer.tick(src[i]!(peer.frame, inputRand[i]!));
    next[i]! += period[i]!;
    ticks++;
    // A peer that finished keeps ticking (sending) until the other one finishes too.
    if (peers[0].status === 'desynced' || peers[1].status === 'desynced') break;
  }

  const hist = peers[0].stats.rollbackHistogram.map((v, d) => v + peers[1].stats.rollbackHistogram[d]!);
  const report: BoutReport = {
    seed: opts.seed,
    conditions,
    ok: false,
    frames: peers[0].frame,
    winner: peers[0].outcome?.winner ?? -1,
    rollbackHistogram: hist,
    framesResimulated: peers[0].stats.framesResimulated + peers[1].stats.framesResimulated,
    stallTicks: peers[0].stats.stallTicks + peers[1].stats.stallTicks,
    syncSkips: peers[0].stats.syncSkips + peers[1].stats.syncSkips,
    maxPredicted: Math.max(peers[0].stats.maxPredicted, peers[1].stats.maxPredicted),
    checksumsCompared: peers[0].stats.checksumsCompared + peers[1].stats.checksumsCompared,
    finalDelays: [peers[0].inputDelay, peers[1].inputDelay],
    rttMeasured: (peers[0].stats.rttMs + peers[1].stats.rttMs) / 2,
    packetsSent: link.stats.sent,
    bytesSent: link.stats.bytes,
    ticks,
    durationMs: clock.now(),
  };

  const fail = (why: string): BoutReport => ({ ...report, ok: false, failure: why });
  if (peers[0].status === 'desynced' || peers[1].status === 'desynced') {
    return fail(`desync at frame ${Math.max(peers[0].desyncFrame, peers[1].desyncFrame)}`);
  }
  if (peers[0].status !== 'finished' || peers[1].status !== 'finished') {
    return fail(`not finished: ${peers[0].status}/${peers[1].status}`);
  }
  if (peers[0].frame !== peers[1].frame) return fail('final frame differs');
  if (peers[0].outcome!.winner !== peers[1].outcome!.winner) return fail('outcome differs');
  const ra = peers[0].replayInputs();
  const rb = peers[1].replayInputs();
  if (!bytesEqual(ra[0], rb[0]) || !bytesEqual(ra[1], rb[1])) return fail('confirmed inputs differ');
  const ca = opts.sim.checksum(peers[0].state) >>> 0;
  const cb = simB.checksum(peers[1].state) >>> 0;
  if (ca !== cb) return fail('final checksum differs');
  const offline = verifyReplay(opts.sim, {
    simVersion: opts.sim.simVersion,
    format: 1,
    seed: params.seed,
    styleP1: 0,
    styleP2: 0,
    bouts: [{ p1: ra[0], p2: ra[1] }],
  });
  if (!offline.ok) return fail(`offline verify: ${offline.error}`);
  if (offline.match.checksums[0] !== ca) return fail('offline re-simulation differs from live state');
  return { ...report, ok: true };
}

/** Wraps a sim so that from `atFrame` on it silently perturbs the state (desync fault injection). */
function corruptingSim<S>(sim: SimLike<S>, atFrame: number): SimLike<S> {
  return {
    ...sim,
    step(state, a, b) {
      const f = sim.frame(state);
      return sim.step(state, a, b === NO_INPUT && f === atFrame ? 0x20 : b);
    },
  } as SimLike<S>;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// ---------------------------------------------------------------- aggregate report

export interface HarnessSummary {
  bouts: number;
  passed: number;
  desyncs: number;
  failures: { seed: number; failure: string }[];
  rollbackHistogram: number[];
  totalTicks: number;
  framesResimulated: number;
  stallTicks: number;
  syncSkips: number;
  maxPredicted: number;
  checksumsCompared: number;
  avgPacketBytes: number;
  byRtt: { label: string; bouts: number; avgRollbackPerTick: number; stallPct: number; p99Depth: number; desyncs: number }[];
  finalDelayCounts: Record<string, number>;
  wallMs: number;
}

export function runHarness<S>(sim: SimLike<S>, bouts: number, baseSeed = 1): { summary: HarnessSummary; reports: BoutReport[] } {
  const t0 = Date.now();
  const reports: BoutReport[] = [];
  for (let i = 0; i < bouts; i++) reports.push(runBout({ sim, seed: (baseSeed + i * 7919) >>> 0 }));
  return { summary: summarize(reports, Date.now() - t0), reports };
}

export function summarize(reports: BoutReport[], wallMs: number): HarnessSummary {
  const hist = new Array(reports[0]?.rollbackHistogram.length ?? 9).fill(0) as number[];
  const finalDelayCounts: Record<string, number> = {};
  let totalTicks = 0;
  let resim = 0;
  let stalls = 0;
  let skips = 0;
  let maxPred = 0;
  let cs = 0;
  let pkts = 0;
  let bytes = 0;
  for (const r of reports) {
    r.rollbackHistogram.forEach((v, d) => (hist[d]! += v));
    totalTicks += r.ticks;
    resim += r.framesResimulated;
    stalls += r.stallTicks;
    skips += r.syncSkips;
    maxPred = Math.max(maxPred, r.maxPredicted);
    cs += r.checksumsCompared;
    pkts += r.packetsSent;
    bytes += r.bytesSent;
    for (const d of r.finalDelays) finalDelayCounts[`${d}f`] = (finalDelayCounts[`${d}f`] ?? 0) + 1;
  }
  const bands: [number, number][] = [
    [20, 60],
    [60, 100],
    [100, 140],
    [140, 180],
    [180, 201],
  ];
  const byRtt = bands.map(([lo, hi]) => {
    const rs = reports.filter((r) => r.conditions.rttMs >= lo && r.conditions.rttMs < hi);
    const h = new Array(hist.length).fill(0) as number[];
    let t = 0;
    let st = 0;
    let rsim = 0;
    for (const r of rs) {
      r.rollbackHistogram.forEach((v, d) => (h[d]! += v));
      t += r.ticks;
      st += r.stallTicks;
      rsim += r.framesResimulated;
    }
    return {
      label: `${lo}–${Math.min(hi, 200)} ms`,
      bouts: rs.length,
      avgRollbackPerTick: t ? rsim / t : 0,
      stallPct: t ? (100 * st) / t : 0,
      p99Depth: percentile(h, 0.99),
      desyncs: rs.filter((r) => r.failure?.startsWith('desync')).length,
    };
  });
  return {
    bouts: reports.length,
    passed: reports.filter((r) => r.ok).length,
    desyncs: reports.filter((r) => r.failure?.startsWith('desync')).length,
    failures: reports.filter((r) => !r.ok).map((r) => ({ seed: r.seed, failure: r.failure ?? '?' })),
    rollbackHistogram: hist,
    totalTicks,
    framesResimulated: resim,
    stallTicks: stalls,
    syncSkips: skips,
    maxPredicted: maxPred,
    checksumsCompared: cs,
    avgPacketBytes: pkts ? bytes / pkts : 0,
    byRtt,
    finalDelayCounts,
    wallMs,
  };
}

/** Smallest depth d such that ≥ q of ticks rolled back ≤ d frames. */
function percentile(hist: number[], q: number): number {
  const total = hist.reduce((a, b) => a + b, 0);
  let acc = 0;
  for (let d = 0; d < hist.length; d++) {
    acc += hist[d]!;
    if (acc >= q * total) return d;
  }
  return hist.length - 1;
}

export function renderMarkdown(s: HarnessSummary, simVersion: string): string {
  const total = s.rollbackHistogram.reduce((a, b) => a + b, 0);
  const maxCount = Math.max(...s.rollbackHistogram);
  const lines: string[] = [];
  lines.push('# Thumb War — netcode harness report (bible §16.3)');
  lines.push('');
  lines.push(`Generated by \`npm run harness -w @thumb-war/net\` against sim \`${simVersion}\` (mock sim until packages/sim lands).`);
  lines.push('Two headless rollback peers over the seeded lossy transport on virtual time; per bout RTT 20–200 ms,');
  lines.push('jitter 0–40 ms, loss 0–5%, clock drift ±0.2% per peer, start offset 0–50 ms. Deterministic: same seeds, same report.');
  lines.push('');
  lines.push('## Result');
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('|---|---|');
  lines.push(`| Bouts | ${s.bouts} |`);
  lines.push(`| Passed (finished, same outcome, same inputs, offline re-sim matches) | ${s.passed} |`);
  lines.push(`| **Desyncs** | **${s.desyncs}** |`);
  lines.push(`| Other failures | ${s.failures.length - s.desyncs} |`);
  lines.push(`| Checksums compared (every 30 f, both peers) | ${s.checksumsCompared} |`);
  lines.push(`| Peer ticks | ${s.totalTicks} |`);
  lines.push(`| Frames re-simulated | ${s.framesResimulated} (${(s.framesResimulated / s.totalTicks).toFixed(3)} per tick) |`);
  lines.push(`| Stall ticks (prediction window full) | ${s.stallTicks} (${((100 * s.stallTicks) / s.totalTicks).toFixed(2)}%) |`);
  lines.push(`| Time-sync skips (≤ 1 per 50 ticks) | ${s.syncSkips} |`);
  lines.push(`| Deepest prediction | ${s.maxPredicted} f (limit 8) |`);
  lines.push(`| Average packet size | ${s.avgPacketBytes.toFixed(1)} bytes |`);
  lines.push(`| Final input delays (per peer) | ${Object.entries(s.finalDelayCounts).sort().map(([k, v]) => `${k}: ${v}`).join(', ')} |`);
  lines.push(`| Wall time | ${(s.wallMs / 1000).toFixed(1)} s |`);
  lines.push('');
  lines.push('## Rollback depth histogram (all ticks, both peers)');
  lines.push('');
  lines.push('| Depth (frames) | Ticks | Share | |');
  lines.push('|---:|---:|---:|---|');
  s.rollbackHistogram.forEach((v, d) => {
    const bar = '█'.repeat(Math.round((40 * Math.sqrt(v)) / Math.sqrt(maxCount || 1)));
    lines.push(`| ${d} | ${v} | ${((100 * v) / (total || 1)).toFixed(2)}% | ${bar} |`);
  });
  lines.push('');
  lines.push('(Bar length is √-scaled so the rare deep rollbacks stay visible.)');
  lines.push('');
  lines.push('## By round-trip time');
  lines.push('');
  lines.push('| RTT | Bouts | Re-simulated frames per tick | Stall ticks | p99 rollback depth | Desyncs |');
  lines.push('|---|---:|---:|---:|---:|---:|');
  for (const b of s.byRtt) {
    lines.push(`| ${b.label} | ${b.bouts} | ${b.avgRollbackPerTick.toFixed(3)} | ${b.stallPct.toFixed(2)}% | ${b.p99Depth} | ${b.desyncs} |`);
  }
  if (s.failures.length) {
    lines.push('');
    lines.push('## Failures');
    lines.push('');
    for (const f of s.failures.slice(0, 50)) lines.push(`- seed ${f.seed}: ${f.failure}`);
  }
  lines.push('');
  return lines.join('\n');
}
