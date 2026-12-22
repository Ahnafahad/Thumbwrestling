import { describe, expect, it } from 'vitest';
import { createLoopbackPair, createLossyPair, VirtualClock } from '../src/transport.ts';

describe('loopback transport', () => {
  it('delivers in order, both ways, and stops after close', () => {
    const [a, b] = createLoopbackPair();
    a.send(Uint8Array.of(1)); a.send(Uint8Array.of(2)); b.send(Uint8Array.of(9));
    expect(b.receive().map((x) => x[0])).toEqual([1, 2]);
    expect(a.receive().map((x) => x[0])).toEqual([9]);
    expect(b.receive()).toEqual([]);
    a.close();
    a.send(Uint8Array.of(3));
    expect(b.receive()).toEqual([]);
    expect(b.open).toBe(false);
  });
});

describe('lossy transport', () => {
  it('delays by rtt/2 + jitter, drops ~loss, and is reproducible by seed', () => {
    const run = (seed: number) => {
      const clock = new VirtualClock();
      const link = createLossyPair({ rttMs: 100, jitterMs: 40, loss: 0.05 }, clock, seed);
      const arrivals: number[] = [];
      for (let i = 0; i < 4000; i++) {
        link.a.send(Uint8Array.of(i & 0xff, i >> 8));
        clock.advance(1);
        for (const p of link.b.receive()) arrivals.push(p[0]! | (p[1]! << 8));
      }
      clock.advance(1000);
      for (const p of link.b.receive()) arrivals.push(p[0]! | (p[1]! << 8));
      return { arrivals, stats: { ...link.stats } };
    };
    const r1 = run(42);
    const r2 = run(42);
    expect(r1).toEqual(r2);
    const lossRate = r1.stats.dropped / r1.stats.sent;
    expect(lossRate).toBeGreaterThan(0.035);
    expect(lossRate).toBeLessThan(0.065);
    expect(r1.stats.delivered).toBe(r1.stats.sent - r1.stats.dropped);
    // jitter 40 ms at 1 packet/ms must reorder some packets
    const outOfOrder = r1.arrivals.filter((v, i) => i > 0 && v < r1.arrivals[i - 1]!).length;
    expect(outOfOrder).toBeGreaterThan(100);
  });

  it('respects the minimum one-way delay', () => {
    const clock = new VirtualClock();
    const link = createLossyPair({ rttMs: 80, jitterMs: 0, loss: 0 }, clock, 1);
    link.a.send(Uint8Array.of(7));
    clock.advance(39);
    expect(link.b.receive()).toEqual([]);
    clock.advance(1);
    expect(link.b.receive().length).toBe(1);
  });
});
