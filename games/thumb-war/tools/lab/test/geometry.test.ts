import { beforeAll, describe, expect, it } from 'vitest';
import { TAP, simulateReplay, type SimEvent } from '../../../packages/sim/src/index.ts';
import { checkGeometry, type GeometryReport } from '../src/geometry.ts';

describe('shipped numbers', () => {
  let r: GeometryReport;
  beforeAll(() => { r = checkGeometry(); });

  it('can touch, pin and reverse from both sides', () => {
    expect(r.verdict).not.toBe('BROKEN');
    expect(r.space).toMatchObject({ baseGap: 1200, startGap: 500, closestTips: 0 });
    for (const side of r.sides) {
      expect(side.attacks.some((a) => a.setupMoves === 0)).toBe(true);
      expect(side.openings.find((o) => o.id === 'pressLunge')!.worked).toBeGreaterThan(0);
      expect(side.openings.find((o) => o.id === 'parried')!.worked).toBeGreaterThan(0);
      expect(side.openings.find((o) => o.id === 'slip')!.worked).toBeGreaterThan(0);
    }
  });
  it('gives both sides the same result', () => {
    expect(r.sides[0].attacks.map((a) => ({ ...a, example: null }))).toEqual(r.sides[1].attacks.map((a) => ({ ...a, example: null })));
    expect(r.sidesMatch).toBe(true);
  });
  it('a straight Lunge from the start position: margin = contact distance − (start gap − travel)', () => {
    const lunge = r.sides[0].attacks.find((a) => a.id === 'lunge')!;
    // start gap 500, travel 480 at level 7 → 20 apart → 140 inside the 160 contact distance; level 0 travels 300 → 200 apart → misses
    expect(lunge.neutral[7]).toBe(140);
    expect(lunge.neutral[0]).toBe(-40);
  });
  it('an example line replays to the same result from its inputs alone', () => {
    const o = r.sides[1].openings.find((x) => x.id === 'pressLunge')!;
    const ev: SimEvent[] = [];
    simulateReplay(o.example!.replay!, ev);
    expect(ev.find((e) => e.type === 'pinLanded')?.p).toBe(1);
  });
  it('spare time is real: the pin still lands that many frames later, and not one more', () => {
    const o = r.sides[0].openings.find((x) => x.id === 'pressLunge')!;
    const base = o.example!.replay!;
    const tapAt = base.inputs[0].lastIndexOf(TAP);
    const landsWith = (late: number) => {
      const mine = new Uint8Array(tapAt + late + 1);
      mine.set(base.inputs[0].slice(0, tapAt));
      mine[tapAt + late] = TAP;
      const ev: SimEvent[] = [];
      simulateReplay({ ...base, inputs: [mine, new Uint8Array(0)] }, ev);
      return ev.some((e) => e.type === 'pinLanded');
    };
    expect(landsWith(o.spareFrames)).toBe(true);
    expect(landsWith(o.spareFrames + 1)).toBe(false);
  });
  it('kick-out windows shrink with Grip, and reversal needs more than 50 Grip', () => {
    const at = (grip: number) => r.kickOut.find((k) => k.grip === grip && !k.sudden)!;
    expect(at(100).escapeFrames).toBeGreaterThan(at(25).escapeFrames);
    expect(at(100).reversalFrames).toBeGreaterThan(0);
    expect(at(51).reversalFrames).toBeGreaterThan(0);
    expect(at(50).reversalFrames).toBe(0);
    expect(at(100).countFrames).toBe(90);
    expect(r.kickOut.find((k) => k.sudden)!.countFrames).toBe(45);
  });
});
