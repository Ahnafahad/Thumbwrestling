// Local load and cost test: `npm run load -w @thumb-war/server` → evidence/load-test.{md,json}.
// Simulated players go through matchmaking, signaling and /verify against a local Miniflare.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { expect, it } from 'vitest';
import type { Miniflare } from 'miniflare';
import { Api, replay, sleep } from '../test/support.ts';
import { startWorker } from '../test/worker.ts';

const PLAYERS = 400;
const ARRIVAL_WINDOW_MS = 10_000;
const SDP_PADDING = 'a=candidate:1 1 udp 2122260223 192.0.2.1 54321 typ host\r\n'.repeat(40); // ≈ 2.3 KB, a realistic SDP

const stats = async (mf: Miniflare): Promise<any> => (await mf.dispatchFetch('http://localhost/__stats')).json();

/** CPU seconds used so far by the workerd processes this test process started. */
function workerdCpu(): number {
  const ps = execSync('ps -eo pid=,ppid=,comm=').toString().trim().split('\n').map((l) => l.trim().split(/\s+/));
  const mine = new Set([String(process.pid)]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [pid, ppid] of ps) if (mine.has(ppid!) && !mine.has(pid!)) grew = !!mine.add(pid!);
  }
  let ticks = 0;
  for (const [pid, , comm] of ps) {
    if (!mine.has(pid!) || !comm!.includes('workerd')) continue;
    const f = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1]!.split(' ');
    ticks += Number(f[11]) + Number(f[12]);
  }
  return ticks / 100;
}

const quantile = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))]!;
const pct = (xs: number[]) => ({ p50: Math.round(quantile(xs, 0.5)), p95: Math.round(quantile(xs, 0.95)), max: Math.round(Math.max(...xs)) });

async function playMatches() {
  const mf = await startWorker({ entry: '../load/entry.ts', limits: '../load/limits.short.ts' });
  try {
    const api = new Api(mf);
    const wait: number[] = [];
    const signaling: number[] = [];
    const verify: number[] = [];
    let wsMessages = 0;
    const outcomes: string[] = [];
    const cpu0 = workerdCpu();
    const t0 = Date.now();
    const player = async (i: number) => {
      await sleep((i / PLAYERS) * ARRIVAL_WINDOW_MS);
      const joined = performance.now();
      const mm = await api.ws('/mm?v=mock-1');
      // Roughly bell-shaped trophies around 500.
      const trophies = 200 + ((i * 37) % 200) + ((i * 91) % 200) + ((i * 53) % 200);
      mm.send({ t: 'join', pref: (['bo1', 'bo3', 'any'] as const)[i % 3], trophies });
      let m: any;
      do {
        m = await mm.next(60_000);
        if (m.t === 'offerOther') mm.send({ t: 'switch', pref: 'any' });
      } while (m.t === 'queued' || m.t === 'offerOther');
      wsMessages += mm.sent;
      if (m.t !== 'match') return outcomes.push(`no match: ${JSON.stringify(m)}`);
      const matched = performance.now();
      wait.push(matched - joined);
      const room = await api.room(m, '&v=mock-1');
      const j = await room.next();
      if (m.slot === 0) room.send({ t: 'sdp', kind: 'offer', sdp: `v=0\r\n${SDP_PADDING}` });
      let got: any;
      do got = await room.next(20_000);
      while (got.t === 'peer');
      if (m.slot === 1) room.send({ t: 'sdp', kind: 'answer', sdp: `v=0\r\n${SDP_PADDING}` });
      room.send({ t: 'bye' });
      wsMessages += room.sent;
      signaling.push(performance.now() - matched);
      const t = performance.now();
      const v: any = await (await api.verify(m.token, replay(j.seed, { fmt: m.fmt }))).json();
      verify.push(performance.now() - t);
      outcomes.push(v.status ?? JSON.stringify(v));
    };
    await Promise.all(Array.from({ length: PLAYERS }, (_, i) => player(i)));
    const cpuS = workerdCpu() - cpu0;
    const seconds = (Date.now() - t0) / 1000;
    await sleep(17_000); // every room expires, so its alarm and deletes are counted
    return { http: api.requests, wsMessages, cpuS, seconds, outcomes, wait: pct(wait), signaling: pct(signaling), verify: pct(verify), server: await stats(mf) };
  } finally {
    await mf.dispose();
  }
}

/** One lonely player for 25 s: what an empty queue costs. */
async function lonelyPlayer() {
  const mf = await startWorker({ entry: '../load/entry.ts' });
  try {
    const c = await new Api(mf).ws('/mm');
    c.send({ t: 'join', pref: 'bo1', trophies: 0 });
    await sleep(25_000);
    return (await stats(mf)).matchmaker;
  } finally {
    await mf.dispose();
  }
}

/** The queue filled to its cap with players who can't be matched yet: the most expensive queue there is. */
async function fullQueue() {
  const mf = await startWorker({ entry: '../load/entry.ts' });
  try {
    const api = new Api(mf);
    const cs = [];
    for (let i = 0; i < 499; i++) {
      const c = await api.ws('/mm');
      c.send({ t: 'join', pref: 'any', trophies: i * 200 });
      cs.push(c);
    }
    await Promise.all(cs.map((c) => c.next(20_000)));
    const last = await api.ws('/mm');
    const t = performance.now();
    last.send({ t: 'join', pref: 'any', trophies: 99_999 });
    await last.next();
    const joinMs = performance.now() - t;
    const refused = (await api.http('/mm', { headers: { Upgrade: 'websocket' } })).status;
    return { joinMs: Math.round(joinMs), refused };
  } finally {
    await mf.dispose();
  }
}

it('load and cost', async () => {
  const full = await fullQueue(); // timed, so it runs alone
  // The lonely player only waits, so it can share the machine with the match load.
  const [m, lonely] = await Promise.all([playMatches(), lonelyPlayer()]);
  const matches = PLAYERS / 2;
  const count = (s: string) => m.outcomes.filter((o) => o === s).length;
  expect(count('pending') + count('verified')).toBe(PLAYERS);
  expect(count('verified')).toBe(matches);
  const { room, matchmaker: mm } = m.server;
  const per = (n: number) => Math.round((n / matches) * 100) / 100;
  const perMatch = {
    workerRequests: per(m.http),
    doRequestsIfEveryMessageCounts: per(room.fetches + mm.fetches + room.messages + mm.messages + room.alarms + mm.alarms),
    doRequestsBilledAt20to1: per(room.fetches + mm.fetches + (room.messages + mm.messages) / 20 + room.alarms + mm.alarms),
    rowsWritten: per(room.rowsWritten + mm.rowsWritten),
    rowsRead: per(room.rowsRead + mm.rowsRead),
    workerdCpuMs: per(m.cpuS * 1000),
  };
  const result = {
    date: new Date().toISOString().slice(0, 10),
    machine: `${cpus().length} × ${cpus()[0]!.model}, local workerd via Miniflare`,
    players: PLAYERS, matches, seconds: m.seconds, perMatch,
    latencyMs: { queue: m.wait, signaling: m.signaling, verify: m.verify },
    lonely25s: { alarms: lonely.alarms, rowsWritten: lonely.rowsWritten },
    fullQueue: full, raw: m.server,
  };
  writeFileSync(new URL('../evidence/load-test.json', import.meta.url), JSON.stringify(result, null, 2) + '\n');
  process.stderr.write(JSON.stringify(result, null, 1) + '\n');
});
