import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { decodeReplay, encodeReplay, verifyReplay, type MatchReplay } from '../src/replay.ts';
import { createMockSim, type MockState } from './mock-sim.ts';
import type { SimLike } from '../src/simlike.ts';

const sim = createMockSim(300);

/** Plays a bout with a scripted input pattern until the sim ends it; returns the inputs. */
function playBout(s: SimLike<MockState>, seed: number, bout: number, p1Hits: number, p2Hits: number) {
  let st = s.init({ seed, styleP1: 0, styleP2: 0, bout });
  const p1: number[] = [];
  const p2: number[] = [];
  while (!s.outcome(st)) {
    const f = s.frame(st);
    const a = f % 4 === 0 && p1Hits ? 0x2e : 0; // dir 1, level 7 → 8 grip per hit
    const b = f % 4 === 2 && p2Hits ? 0x2e : 0;
    p1.push(a); p2.push(b);
    st = s.step(st, a, b);
  }
  return { p1: Uint8Array.from(p1), p2: Uint8Array.from(p2) };
}

const bo1: MatchReplay = { simVersion: 'mock-1', format: 1, seed: 9, styleP1: 1, styleP2: 2, bouts: [playBout(sim, 9, 0, 1, 0)] };

describe('replay codec', () => {
  it('round-trips', () => {
    const r = decodeReplay(encodeReplay(bo1));
    expect(r.ok && r.replay).toEqual(bo1);
  });
  it('never throws on arbitrary bytes (property)', () => {
    fc.assert(fc.property(fc.uint8Array({ maxLength: 300 }), (b) => { decodeReplay(b); }), { numRuns: 3000 });
    const good = encodeReplay(bo1);
    fc.assert(
      fc.property(fc.integer({ min: 0, max: good.length - 1 }), fc.integer({ min: 0, max: 255 }), (i, v) => {
        const m = good.slice(); m[i] = v; decodeReplay(m);
      }),
    );
  });
  it('rejects oversize, trailing bytes and bad headers', () => {
    expect(decodeReplay(new Uint8Array(20000)).ok).toBe(false);
    expect(decodeReplay(new Uint8Array([...encodeReplay(bo1), 0])).ok).toBe(false);
    const badFmt = encodeReplay(bo1); badFmt[4] = 2;
    expect(decodeReplay(badFmt)).toEqual({ ok: false, error: 'bad format' });
  });
});

describe('verifyReplay', () => {
  it('derives the winner from the sim alone', () => {
    const v = verifyReplay(sim, bo1);
    expect(v.ok && v.match.winner).toBe(1);
  });
  it('Bo3: needs two bout wins, refuses bouts after the decision', () => {
    const b = (i: number, w: 1 | 2) => playBout(sim, 9, i, w === 1 ? 1 : 0, w === 2 ? 1 : 0);
    const two = verifyReplay(sim, { ...bo1, format: 3, bouts: [b(0, 2), b(1, 2)] });
    expect(two.ok && two.match).toMatchObject({ winner: 2, boutWinners: [2, 2] });
    const three = verifyReplay(sim, { ...bo1, format: 3, bouts: [b(0, 1), b(1, 2), b(2, 1)] });
    expect(three.ok && three.match.winner).toBe(1);
    expect(verifyReplay(sim, { ...bo1, format: 3, bouts: [b(0, 1), b(1, 1), b(2, 2)] })).toEqual({ ok: false, error: 'bouts after the match was decided' });
    expect(verifyReplay(sim, { ...bo1, format: 3, bouts: [b(0, 1)] })).toEqual({ ok: false, error: 'match incomplete' });
  });
  it('rejects inputs after the bout ended, unfinished bouts, bad bytes and version mismatch', () => {
    const { p1, p2 } = bo1.bouts[0]!;
    const longer = { p1: Uint8Array.from([...p1, 0]), p2: Uint8Array.from([...p2, 0]) };
    expect(verifyReplay(sim, { ...bo1, bouts: [longer] }).ok).toBe(false);
    const shorter = { p1: p1.slice(0, 10), p2: p2.slice(0, 10) };
    expect(verifyReplay(sim, { ...bo1, bouts: [shorter] })).toEqual({ ok: false, error: 'bout 0 did not finish' });
    const bad = { p1: p1.slice(), p2: p2.slice() }; bad.p2[3] = 0xff;
    expect(verifyReplay(sim, { ...bo1, bouts: [bad] })).toEqual({ ok: false, error: 'invalid input at bout 0 frame 3' });
    expect(verifyReplay(sim, { ...bo1, simVersion: 'mock-0' }).ok).toBe(false);
  });
  it('a tampered input changes the verified checksum', () => {
    const v1 = verifyReplay(sim, bo1);
    const t = { p1: bo1.bouts[0]!.p1.slice(), p2: bo1.bouts[0]!.p2.slice() };
    t.p2[1] = 0x20;
    const v2 = verifyReplay(sim, { ...bo1, bouts: [t] });
    expect(v1.ok && v2.ok && v1.match.checksums[0] !== v2.match.checksums[0]).toBe(true);
  });
});
