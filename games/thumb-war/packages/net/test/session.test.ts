import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { RollbackSession } from '../src/session.ts';
import { createLoopbackPair, VirtualClock } from '../src/transport.ts';
import { encodePacket } from '../src/packet.ts';
import { mulberry32 } from '../src/hash.ts';
import { runBout, sparseRandomInputs } from '../src/harness.ts';
import { createMockSim } from './mock-sim.ts';
import { bothDone, makeDuo } from './duo.ts';

const sim = createMockSim(600);
const randomInputs = (seed: number) => {
  const r = [mulberry32(seed), mulberry32(seed + 1)];
  return (peer: 0 | 1, f: number) => sparseRandomInputs(f, r[peer]!);
};

describe('RollbackSession basics', () => {
  it('rejects a sim whose init is not at frame 0', () => {
    const bad = { ...sim, init: () => { const s = sim.init({ seed: 1, styleP1: 0, styleP2: 0, bout: 0 }); return sim.step(s, 0, 0); } };
    const [t] = createLoopbackPair();
    expect(() => new RollbackSession({ sim: bad, params: { seed: 1, styleP1: 0, styleP2: 0, bout: 0 }, localPlayer: 1, transport: t, clock: new VirtualClock() })).toThrow();
  });

  it('applies the local input delay: an input pressed at frame F lands at frame F + D', () => {
    const d = makeDuo(sim, { rttMs: 0, jitterMs: 0, loss: 0 }, { inputDelay: 2, adaptiveDelay: false });
    let pressedAt = -1;
    d.run({
      maxMs: 2000,
      until: () => d.a.frame > 40,
      inputs: (peer, f) => {
        if (peer === 0 && f === 10) { pressedAt = f; return 0x24; }
        return 0;
      },
    });
    d.run({ maxMs: 60_000, until: () => bothDone(d) });
    expect(bothDone(d)).toBe(true);
    const [p1] = d.a.replayInputs();
    expect(pressedAt).toBe(10);
    expect(p1.indexOf(0x24)).toBe(12);
  });

  it('plays a full bout over a perfect link with no rollbacks and identical results', () => {
    const d = makeDuo(sim, { rttMs: 0, jitterMs: 0, loss: 0 });
    d.run({ maxMs: 60_000, until: () => bothDone(d), inputs: randomInputs(3) });
    expect(bothDone(d)).toBe(true);
    expect(d.a.outcome).toEqual(d.b.outcome);
    expect(d.a.replayInputs()).toEqual(d.b.replayInputs());
    expect(d.a.stats.framesResimulated + d.b.stats.framesResimulated).toBe(0);
    expect(d.a.stats.checksumsCompared).toBeGreaterThan(0);
  });

  it('rolls back and still converges over a bad link (RTT 200, jitter 40, loss 5%)', () => {
    const d = makeDuo(sim, { rttMs: 200, jitterMs: 40, loss: 0.05 });
    d.run({ maxMs: 120_000, until: () => bothDone(d), inputs: randomInputs(4) });
    expect(bothDone(d)).toBe(true);
    expect(d.a.stats.framesResimulated).toBeGreaterThan(0);
    expect(d.a.replayInputs()).toEqual(d.b.replayInputs());
    expect(sim.checksum(d.a.state)).toBe(sim.checksum(d.b.state));
    expect(d.a.stats.maxPredicted).toBeLessThanOrEqual(8);
    expect(d.a.stats.inputDelay).toBe(3);
  });

  it('chooses 1 frame of delay on a fast link', () => {
    const d = makeDuo(sim, { rttMs: 20, jitterMs: 0, loss: 0 });
    d.run({ maxMs: 3000 });
    expect(d.a.inputDelay).toBe(1);
    expect(d.b.inputDelay).toBe(1);
  });

  it('never predicts more than maxRollback frames and replays equal offline re-simulation (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000_000 }), fc.integer({ min: 2, max: 8 }), (seed, maxRollback) => {
        const r = runBout({ sim, seed, maxRollback });
        expect(r.ok, r.failure).toBe(true);
        expect(r.maxPredicted).toBeLessThanOrEqual(maxRollback);
      }),
      { numRuns: 60 },
    );
  });
});

describe('desync detection', () => {
  it('flags a desync at the next checksum after one peer computes differently', () => {
    const r = runBout({ sim, seed: 11, corruptP2AtFrame: 100, conditions: { rttMs: 60, jitterMs: 10, loss: 0.01 } });
    expect(r.ok).toBe(false);
    expect(r.failure).toMatch(/^desync at frame (120|150)$/);
  });
});

describe('time sync', () => {
  it('slows the faster peer by at most 2% and keeps stalls rare', () => {
    // B's clock runs 1% fast: without time sync B would pull ahead and keep hitting the rollback limit.
    const d = makeDuo(createMockSim(3600), { rttMs: 80, jitterMs: 10, loss: 0 }, { rateB: 0.99 });
    let ticksB = 0;
    // No inputs, so the bout runs its full 3,600 frames (60 s): B must drop ~36 ticks.
    d.run({ maxMs: 120_000, until: () => bothDone(d), hook: () => ticksB++ });
    expect(bothDone(d)).toBe(true);
    expect(d.b.stats.syncSkips).toBeGreaterThanOrEqual(30);
    expect(d.a.stats.stallTicks + d.b.stats.stallTicks).toBe(0);
    expect(d.b.stats.syncSkips).toBeLessThanOrEqual(Math.ceil(ticksB / 50));
    expect(d.a.stats.syncSkips).toBeLessThan(d.b.stats.syncSkips / 4);
  });
});

describe('disconnects', () => {
  it('freezes during a 1.5 s blackout, shows reconnecting, then recovers and finishes in sync', () => {
    const d = makeDuo(sim, { rttMs: 100, jitterMs: 20, loss: 0.02 });
    const statuses = new Set<string>();
    let frameAtBlackoutEnd = -1;
    d.run({
      maxMs: 120_000,
      until: () => bothDone(d),
      inputs: randomInputs(6),
      hook: (now) => {
        if (now >= 3000 && now < 4500) d.link.setConditions({ loss: 1 });
        else d.link.setConditions({ loss: 0.02 });
        if (now >= 3000 && now < 4500) statuses.add(d.a.status);
        if (frameAtBlackoutEnd < 0 && now >= 4500) frameAtBlackoutEnd = d.a.frame;
      },
    });
    expect(statuses.has('reconnecting')).toBe(true);
    // 4.5 s at 60 Hz would be 270 frames; the sim froze within maxRollback (+ packets in flight) of the cut at 180.
    expect(frameAtBlackoutEnd).toBeGreaterThan(180);
    expect(frameAtBlackoutEnd).toBeLessThanOrEqual(180 + 8 + 2 + 6);
    expect(bothDone(d)).toBe(true);
    expect(d.a.replayInputs()).toEqual(d.b.replayInputs());
  });

  it('declares the peer disconnected after 3 s of silence', () => {
    const d = makeDuo(sim, { rttMs: 60, jitterMs: 0, loss: 0 });
    d.run({ maxMs: 8000, hook: (now) => { if (now > 2000) d.link.setConditions({ loss: 1 }); } });
    expect(d.a.status).toBe('disconnected');
    expect(d.b.status).toBe('disconnected');
  });
});

describe('hostile remote', () => {
  it('ignores garbage and wrong-bout packets, and counts conflicting resends', () => {
    const [mine, theirs] = createLoopbackPair();
    const clock = new VirtualClock();
    const s = new RollbackSession({ sim, params: { seed: 1, styleP1: 0, styleP2: 0, bout: 0 }, localPlayer: 1, transport: mine, clock });
    const pkt = (start: number, inputs: number[], bout = 0) =>
      encodePacket({ bout, ack: -1, start, inputs: Uint8Array.from(inputs), frame: 0, advantage: 0, sendTime: 0, echoTime: 0, echoDelay: 0xffff, csFrame: -1, checksum: 0 });
    theirs.send(new Uint8Array([1, 2, 3]));
    theirs.send(pkt(0, [0, 0, 0], 5));
    theirs.send(pkt(0, [0, 0, 0x24]));
    theirs.send(pkt(2, [0x44])); // conflicts with the 0x24 already received for frame 2
    theirs.send(pkt(500, [1, 1])); // far beyond the window: ignored
    clock.advance(16);
    s.tick(0);
    expect(s.stats.invalidPackets).toBe(2);
    expect(s.stats.inputConflicts).toBe(1);
    expect(s.confirmedFrame).toBeLessThanOrEqual(2);
    expect(s.status).toBe('running');
  });
});
