import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { ACTION, Dir, FLICK, NO_INPUT, decode, describe as describeByte, encodeSwipe, isValidByte } from '../src/byte';
import { cardinal, screenToSim, simToScreen, type CameraId, type ScreenDir } from '../src/mapping';

describe('1-byte input codec (§5.2)', () => {
  it('round-trips every swipe', () => {
    for (const dir of [1, 2, 3, 4] as const)
      for (const tier of [0, 1] as const)
        for (let level = 0; level < 8; level++) {
          const b = encodeSwipe(dir, tier, level);
          expect(b).toBeGreaterThan(0);
          expect(b).toBeLessThan(256);
          expect(decode(b)).toEqual({ kind: 'swipe', dir, tier, level });
        }
  });
  it('has exactly 67 valid bytes: idle, action, flick and 64 swipes', () => {
    let n = 0;
    for (let b = 0; b < 256; b++) if (isValidByte(b)) n++;
    expect(n).toBe(67);
    expect(decode(NO_INPUT).kind).toBe('none');
    expect(decode(ACTION).kind).toBe('action');
    expect(decode(FLICK).kind).toBe('flick');
    expect(describeByte(encodeSwipe(Dir.TOWARD, 1, 7))).toBe('toward/full/L7');
  });
  it('rejects out-of-range fields', () => {
    expect(() => encodeSwipe(5 as never, 0, 0)).toThrow();
    expect(() => encodeSwipe(1, 0, 8)).toThrow();
    expect(isValidByte(256)).toBe(false);
    expect(isValidByte(-1)).toBe(false);
    expect(isValidByte(1.5)).toBe(false);
  });
  it('never decodes garbage into an action or flick (property)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 255 }), (b) => {
      const d = decode(b);
      if (d.kind === 'action') expect(b).toBe(ACTION);
      if (d.kind === 'flick') expect(b).toBe(FLICK);
    }));
  });
});

describe('view-relative mapping (§6.1 table)', () => {
  const cases: [CameraId, ScreenDir, number][] = [
    ['knuckle', 'up', Dir.TOWARD], ['knuckle', 'down', Dir.AWAY], ['knuckle', 'left', Dir.LEFT], ['knuckle', 'right', Dir.RIGHT],
    ['side', 'right', Dir.TOWARD], ['side', 'left', Dir.AWAY], ['side', 'up', Dir.LEFT], ['side', 'down', Dir.RIGHT],
  ];
  it.each(cases)('%s: swipe %s → sim %i', (cam, screen, dir) => {
    expect(screenToSim(screen, cam, false)).toBe(dir);
  });
  it('left-hand Side Profile: you on the right, toward = left', () => {
    expect(screenToSim('left', 'side', true)).toBe(Dir.TOWARD);
    expect(screenToSim('right', 'side', true)).toBe(Dir.AWAY);
  });
  it('left-hand Over-the-Knuckle mirrors laterals only', () => {
    expect(screenToSim('up', 'knuckle', true)).toBe(Dir.TOWARD);
    expect(screenToSim('left', 'knuckle', true)).toBe(Dir.RIGHT);
  });
  it('every (camera, hand) mapping is a bijection and simToScreen inverts it', () => {
    for (const cam of ['side', 'knuckle'] as const)
      for (const lh of [false, true]) {
        const seen = new Set<number>();
        for (const s of ['up', 'down', 'left', 'right'] as const) {
          const d = screenToSim(s, cam, lh);
          seen.add(d);
          expect(simToScreen(d, cam, lh)).toBe(s);
        }
        expect(seen.size).toBe(4);
      }
  });
  it('cardinal picks the nearest axis (±45°)', () => {
    expect(cardinal(10, 1)).toBe('right');
    expect(cardinal(-10, 9)).toBe('left');
    expect(cardinal(1, -10)).toBe('up');
    expect(cardinal(0, 3)).toBe('down');
  });
});
