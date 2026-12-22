// Bible §16.1 property tests: no NaN/overflow, tips stay in their reach discs, bouts always end by frame 1800,
// plus determinism and P1/P2 mirror symmetry (the sim must not favour either seat).
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  CONFIG, STYLE_IDS, createBout, serialize, checksum, stepInPlace, encodeInput, type Bout, type SimEvent, type StyleId, type Thumb,
} from '../src/index.ts';

const inputByte = fc.oneof(
  { weight: 12, arbitrary: fc.constant(0) },
  { weight: 6, arbitrary: fc.tuple(fc.integer({ min: 1, max: 4 }), fc.boolean(), fc.integer({ min: 0, max: 7 })).map(([d, f, l]) => encodeInput(d, f, l)) },
  { weight: 1, arbitrary: fc.constant(encodeInput(0, false, 0, true)) }, // tap
  { weight: 1, arbitrary: fc.constant(encodeInput(1, false, 0, true)) }, // flick
  { weight: 1, arbitrary: fc.integer({ min: 0, max: 255 }) }, // any byte, even invalid ones, must be safe
);
const inputs = fc.array(fc.tuple(inputByte, inputByte), { minLength: 1, maxLength: 1900 });
const style = fc.constantFrom<StyleId>(...STYLE_IDS);
const RUNS = Number(process.env.PROP_RUNS ?? 150);

function play(seq: [number, number][], styles: [StyleId, StyleId], onFrame?: (b: Bout) => void, ev?: SimEvent[]): Bout {
  const b = createBout({ styles });
  for (const [a, c] of seq) {
    if (b.over) break;
    stepInPlace(b, a, c, ev);
    onFrame?.(b);
  }
  while (!b.over) { stepInPlace(b, 0, 0, ev); onFrame?.(b); }
  return b;
}

// The mirror image of a bout: seats swapped, every world-space vector negated.
const FLIP = new Set(['x', 'y', 'baseX', 'baseY', 'side', 'vx', 'vy']);
/** First state value (any field, any frame) where `b` is not the seat-swapped mirror of `a`; '' if it is. */
function mirrorDiff(a: Bout, b: Bout): string {
  for (const k of ['frame', 'phase', 'hitstop', 'over', 'endReason', 'bellRule', 'finish'] as const) if (a[k] !== b[k]) return `${k} ${a[k]} vs ${b[k]}`;
  if (b.winner !== (a.winner === 0 || a.winner === 1 ? 1 - a.winner : a.winner)) return `winner ${a.winner} vs ${b.winner}`;
  for (let i = 0; i < 2; i++) {
    const p = a.p[i]!, q = b.p[1 - i]!;
    for (const k of Object.keys(p) as (keyof Thumb)[]) if ((FLIP.has(k) ? -p[k] : p[k]) !== q[k]) return `P${i + 1} ${k} ${p[k]} vs mirrored ${q[k]}`;
  }
  return '';
}

describe('sim properties (§16.1)', () => {
  it('every state value is a safe 32-bit integer; tips stay in reach; Grip and height stay in range', async () => {
    await fc.assert(fc.property(inputs, style, style, (seq, s1, s2) => {
      const R2 = CONFIG.world.reach * CONFIG.world.reach;
      play(seq, [s1, s2], (b) => {
        for (const v of serialize(b)) {
          if (!Number.isInteger(v) || v > 2 ** 31 - 1 || v < -(2 ** 31)) throw new Error(`bad value ${v} at frame ${b.frame}`);
        }
        for (const t of b.p) {
          const dx = t.x - t.baseX, dy = t.y - t.baseY;
          if (dx * dx + dy * dy > R2) throw new Error(`tip outside reach at frame ${b.frame}`);
          if (Math.abs(t.x) > CONFIG.world.halfWidth) throw new Error('tip off the surface');
          if (t.grip < 0 || t.grip > t.gripMax) throw new Error(`grip ${t.grip} out of range`);
          if (t.h < 0 || t.h > 1000) throw new Error(`height ${t.h} out of range`);
          if (t.grit < 0 || t.grit > CONFIG.grit.max) throw new Error('grit out of range');
        }
      });
    }), { numRuns: RUNS });
  });

  it('every bout ends by frame 1800 with a winner or a draw', async () => {
    await fc.assert(fc.property(inputs, style, style, (seq, s1, s2) => {
      const b = play(seq, [s1, s2]);
      expect(b.over).toBe(1);
      expect(b.frame).toBeLessThanOrEqual(CONFIG.clock.bellAt);
      expect([0, 1, 2]).toContain(b.winner);
    }), { numRuns: RUNS });
  });

  it('same inputs → same checksum and same events (determinism)', async () => {
    await fc.assert(fc.property(inputs, style, style, (seq, s1, s2) => {
      const e1: SimEvent[] = [], e2: SimEvent[] = [];
      const a = play(seq, [s1, s2], undefined, e1);
      const b = play(seq, [s1, s2], undefined, e2);
      expect(checksum(a)).toBe(checksum(b));
      expect(e1).toEqual(e2);
    }), { numRuns: Math.ceil(RUNS / 3) });
  });

  it('swapping the seats mirrors the whole bout (no P1/P2 bias)', async () => {
    await fc.assert(fc.property(inputs, style, style, (seq, s1, s2) => {
      const e1: SimEvent[] = [], e2: SimEvent[] = [];
      const a = createBout({ styles: [s1, s2] }), b = createBout({ styles: [s2, s1] });
      for (let f = 0; !a.over && !b.over; f++) {
        const [x, y] = seq[f] ?? [0, 0];
        stepInPlace(a, x, y, e1);
        stepInPlace(b, y, x, e2);
        const diff = mirrorDiff(a, b); // every field, `opening` included, on every frame
        if (diff) throw new Error(`frame ${a.frame}: ${diff}`);
      }
      const key = (e: SimEvent, flip: boolean) => `${e.f}|${e.type}|${e.p === -1 ? -1 : flip ? 1 - e.p : e.p}|${e.v}`;
      expect(e2.map((e) => key(e, true)).sort()).toEqual(e1.map((e) => key(e, false)).sort());
    }), { numRuns: RUNS });
  });
});
