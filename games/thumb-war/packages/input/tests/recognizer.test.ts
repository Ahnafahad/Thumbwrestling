import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { ACTION, Dir, FLICK, decode, isValidByte } from '../src/byte';
import { DEFAULT_CONFIG, levelFor, mmPerPx, recognize, recognizeAll, initialState, type PointerSample, type Surface, type ViewSettings } from '../src/recognizer';

const PHONE: Surface = { width: 390, height: 844, screenShortPx: 390 };
const SIDE: ViewSettings = { camera: 'side', leftHand: false };
const KNUCKLE: ViewSettings = { camera: 'knuckle', leftHand: false };
const PX_PER_MM = 1 / mmPerPx(PHONE); // ≈ 5.57 px

/** A straight swipe from the screen centre: `mm` long, lasting `ms`, sampled every 8 ms. */
function swipe(dxMm: number, dyMm: number, ms: number, opts: { x0?: number; y0?: number; id?: number; surface?: Surface } = {}): PointerSample[] {
  const s = opts.surface ?? PHONE;
  const k = 1 / mmPerPx(s);
  const x0 = opts.x0 ?? s.width / 2, y0 = opts.y0 ?? s.height / 2, id = opts.id ?? 1;
  const out: PointerSample[] = [{ type: 'down', id, t: 0, x: x0, y: y0 }];
  const n = Math.max(1, Math.round(ms / 8));
  for (let i = 1; i <= n; i++) out.push({ type: 'move', id, t: (ms * i) / n, x: x0 + (dxMm * k * i) / n, y: y0 + (dyMm * k * i) / n });
  out.push({ type: 'up', id, t: ms + 8, x: x0 + dxMm * k, y: y0 + dyMm * k });
  return out;
}

describe('distance normalisation', () => {
  it('maps a 390 px phone to 70 mm', () => {
    expect(mmPerPx(PHONE) * 390).toBeCloseTo(70);
  });
  it('clamps desktop screens so a mouse drag stays reasonable', () => {
    expect(mmPerPx({ width: 1280, height: 800, screenShortPx: 1080 })).toBeCloseTo(70 / 480);
  });
});

describe('commit, upgrade, tap, flick (§5.2)', () => {
  it('commits the half move as soon as travel reaches 4 mm, before release', () => {
    const out = recognizeAll(swipe(8, 0, 120), PHONE, SIDE);
    expect(out[0].kind).toBe('commit');
    const d = decode(out[0].byte);
    expect(d).toMatchObject({ kind: 'swipe', dir: Dir.TOWARD, tier: 0 });
    // 4 mm of an 8 mm / 120 ms swipe is reached at ~60 ms, long before the 128 ms release
    expect(out[0].t).toBeLessThanOrEqual(64);
    expect(out).toHaveLength(1);
  });
  it('upgrades to the full move when 11 mm is passed inside the window', () => {
    const out = recognizeAll(swipe(20, 0, 60), PHONE, SIDE);
    expect(out.map((e) => e.kind)).toEqual(['commit', 'upgrade']);
    expect(decode(out[1].byte)).toMatchObject({ kind: 'swipe', dir: Dir.TOWARD, tier: 1 });
    expect(out[1].t - out[0].t).toBeLessThanOrEqual(DEFAULT_CONFIG.upgradeWindowMs);
  });
  it('a slow long drag stays a half move (upgrade window passed)', () => {
    const out = recognizeAll(swipe(20, 0, 600), PHONE, SIDE);
    expect(out.map((e) => e.kind)).toEqual(['commit']);
  });
  it('one sample past 11 mm commits straight to the full move', () => {
    const out = recognizeAll([{ type: 'down', id: 1, t: 0, x: 200, y: 400 }, { type: 'move', id: 1, t: 16, x: 200 + 12 * PX_PER_MM, y: 400 }], PHONE, SIDE);
    expect(out).toHaveLength(1);
    expect(decode(out[0].byte)).toMatchObject({ tier: 1 });
  });
  it('tap: < 4 mm and < 180 ms → ACTION', () => {
    expect(recognizeAll(swipe(1, 1, 80), PHONE, SIDE).map((e) => e.byte)).toEqual([ACTION]);
  });
  it('a long press is not a tap', () => {
    expect(recognizeAll(swipe(1, 0, 400), PHONE, SIDE)).toEqual([]);
  });
  it('flick up within 120 ms also emits FLICK (kick-out) after the commit', () => {
    const out = recognizeAll(swipe(0, -9, 80), PHONE, KNUCKLE);
    expect(out.map((e) => e.kind)).toEqual(['commit', 'flick']);
    expect(out[1].byte).toBe(FLICK);
    expect(decode(out[0].byte)).toMatchObject({ dir: Dir.TOWARD });
  });
  it('the same flick in Side Profile commits a far-side step plus the flick', () => {
    const out = recognizeAll(swipe(0, -9, 80), PHONE, SIDE);
    expect(decode(out[0].byte)).toMatchObject({ dir: Dir.LEFT });
    expect(out.some((e) => e.byte === FLICK)).toBe(true);
  });
  it('a slow upward swipe is not a flick', () => {
    expect(recognizeAll(swipe(0, -9, 300), PHONE, KNUCKLE).some((e) => e.kind === 'flick')).toBe(false);
  });
  it('ignores gestures that start in the 24 px edge margin', () => {
    expect(recognizeAll(swipe(10, 0, 60, { x0: 10 }), PHONE, SIDE)).toEqual([]);
    expect(recognizeAll(swipe(0, -10, 60, { y0: 830 }), PHONE, SIDE)).toEqual([]);
  });
  it('ignores a second finger while the first is down', () => {
    let st = initialState;
    const feed = (s: PointerSample) => { const r = recognize(st, s, PHONE, SIDE); st = r.state; return r.out; };
    feed({ type: 'down', id: 1, t: 0, x: 200, y: 400 });
    feed({ type: 'down', id: 2, t: 5, x: 100, y: 400 });
    expect(feed({ type: 'move', id: 2, t: 20, x: 200, y: 400 })).toEqual([]);
    expect(feed({ type: 'move', id: 1, t: 30, x: 240, y: 400 })[0].kind).toBe('commit');
  });
  it('cancel ends the gesture without output', () => {
    let st = recognize(initialState, { type: 'down', id: 1, t: 0, x: 200, y: 400 }, PHONE, SIDE).state;
    st = recognize(st, { type: 'cancel', id: 1, t: 10, x: 200, y: 400 }, PHONE, SIDE).state;
    expect(st.gesture).toBeNull();
  });
  it('left-hand Side Profile: swiping left is toward the opponent', () => {
    const out = recognizeAll(swipe(-8, 0, 100), PHONE, { camera: 'side', leftHand: true });
    expect(decode(out[0].byte)).toMatchObject({ dir: Dir.TOWARD });
  });
  it('faster/longer swipes give higher levels', () => {
    const slow = decode(recognizeAll(swipe(5, 0, 300), PHONE, SIDE)[0].byte);
    const fast = decode(recognizeAll(swipe(10, 0, 70), PHONE, SIDE)[0].byte);
    if (slow.kind !== 'swipe' || fast.kind !== 'swipe') throw new Error('expected swipes');
    expect(fast.level).toBeGreaterThan(slow.level);
    expect(levelFor(0, 0)).toBe(0);
    expect(levelFor(0, 100)).toBe(7);
    expect(levelFor(1, 30)).toBe(7);
  });
});

describe('recognizer properties', () => {
  const sampleArb = fc.array(
    fc.record({
      type: fc.constantFrom('down', 'move', 'move', 'move', 'up', 'cancel') as fc.Arbitrary<PointerSample['type']>,
      id: fc.integer({ min: 1, max: 2 }),
      dt: fc.integer({ min: 0, max: 60 }),
      x: fc.double({ min: -50, max: 450, noNaN: true }),
      y: fc.double({ min: -50, max: 900, noNaN: true }),
    }),
    { maxLength: 60 },
  ).map((arr) => { let t = 0; return arr.map(({ dt, ...s }) => ({ ...s, t: (t += dt) })); });
  const viewArb = fc.record({ camera: fc.constantFrom('side', 'knuckle') as fc.Arbitrary<'side' | 'knuckle'>, leftHand: fc.boolean() });

  it('only ever emits valid bytes, and is deterministic', () => {
    fc.assert(fc.property(sampleArb, viewArb, (samples, view) => {
      const a = recognizeAll(samples, PHONE, view);
      expect(a.every((e) => isValidByte(e.byte) && e.byte !== 0)).toBe(true);
      expect(recognizeAll(samples, PHONE, view)).toEqual(a);
    }), { numRuns: 500 });
  });

  it('per gesture: ≤1 commit, ≤1 upgrade (after a matching commit), ≤1 flick, tap excludes the rest', () => {
    fc.assert(fc.property(sampleArb, viewArb, (samples, view) => {
      let st = initialState;
      let cur: string[] = [];
      let commitDir = -1;
      const check = () => {
        const c = (k: string) => cur.filter((x) => x === k).length;
        expect(c('commit')).toBeLessThanOrEqual(1);
        expect(c('upgrade')).toBeLessThanOrEqual(1);
        expect(c('flick')).toBeLessThanOrEqual(1);
        expect(c('tap')).toBeLessThanOrEqual(1);
        if (c('tap')) expect(cur).toEqual(['tap']);
      };
      for (const s of samples) {
        const before = st.gesture;
        const r = recognize(st, s, PHONE, view);
        if (!before && r.state.gesture) { cur = []; commitDir = -1; }
        for (const e of r.out) {
          cur.push(e.kind);
          if (e.kind === 'commit') commitDir = e.dir!;
          if (e.kind === 'upgrade') { expect(commitDir).toBe(e.dir); expect(e.tier).toBe(1); }
        }
        check();
        st = r.state;
      }
    }), { numRuns: 500 });
  });

  it('feel is screen-independent: the same physical gesture gives the same bytes on any phone', () => {
    fc.assert(fc.property(
      fc.double({ min: -25, max: 25, noNaN: true }), fc.double({ min: -25, max: 25, noNaN: true }),
      fc.integer({ min: 20, max: 400 }), fc.integer({ min: 320, max: 480 }), viewArb,
      (dx, dy, ms, w, view) => {
        const other: Surface = { width: w, height: Math.round(w * 2.16), screenShortPx: w };
        if (Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.05) return; // exactly ±45° is a float coin-flip
        const norm = (e: { kind: string; byte: number }) => { const d = decode(e.byte); return d.kind === 'swipe' ? [e.kind, d.dir, d.tier, d.level] : [e.kind, e.byte, 0, 0]; };
        const a = recognizeAll(swipe(dx, dy, ms), PHONE, view).map(norm);
        const b = recognizeAll(swipe(dx, dy, ms, { surface: other }), other, view).map(norm);
        expect(b.map((x) => x.slice(0, 3))).toEqual(a.map((x) => x.slice(0, 3)));
        // levels may differ by one only where float rounding lands exactly on a quantisation step
        b.forEach((x, i) => expect(Math.abs((x[3] as number) - (a[i][3] as number))).toBeLessThanOrEqual(1));
      }), { numRuns: 300 });
  });

  it('a committed swipe goes the way the finger went, through the camera table', () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }), fc.double({ min: 5, max: 25, noNaN: true }), viewArb, (a, mm, view) => {
      const dx = Math.cos(a) * mm, dy = Math.sin(a) * mm;
      if (Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.5) return; // skip the ±45° seams
      const out = recognizeAll(swipe(dx, dy, 100), PHONE, view);
      const screen = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      expect(out[0].screen).toBe(screen);
    }), { numRuns: 300 });
  });
});
