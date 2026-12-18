import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { ACTION, Dir, FLICK, decode, encodeSwipe } from '../src/byte';
import { keyToEmit, isGameKey } from '../src/keyboard';
import { FrameInputQueue } from '../src/queue';
import type { Emit } from '../src/recognizer';

const SIDE = { camera: 'side' as const, leftHand: false };
const KNUCKLE = { camera: 'knuckle' as const, leftHand: false };

describe('keyboard mapping (§5.1)', () => {
  it('arrow/WASD are screen directions, mapped per camera', () => {
    expect(decode(keyToEmit({ code: 'ArrowRight', shift: false, repeat: false, t: 0 }, SIDE)!.byte)).toMatchObject({ dir: Dir.TOWARD, tier: 0 });
    expect(decode(keyToEmit({ code: 'KeyW', shift: false, repeat: false, t: 0 }, KNUCKLE)!.byte)).toMatchObject({ dir: Dir.TOWARD });
    expect(decode(keyToEmit({ code: 'KeyW', shift: false, repeat: false, t: 0 }, SIDE)!.byte)).toMatchObject({ dir: Dir.LEFT });
  });
  it('Shift selects the long tier; Space is the action', () => {
    expect(decode(keyToEmit({ code: 'KeyD', shift: true, repeat: false, t: 0 }, SIDE)!.byte)).toMatchObject({ dir: Dir.TOWARD, tier: 1 });
    expect(keyToEmit({ code: 'Space', shift: false, repeat: false, t: 0 }, SIDE)!.byte).toBe(ACTION);
  });
  it('ignores auto-repeat and non-game keys', () => {
    expect(keyToEmit({ code: 'KeyD', shift: false, repeat: true, t: 0 }, SIDE)).toBeNull();
    expect(keyToEmit({ code: 'KeyQ', shift: false, repeat: false, t: 0 }, SIDE)).toBeNull();
    expect(isGameKey('Space')).toBe(true);
    expect(isGameKey('Tab')).toBe(false);
  });
});

const commit = (dir: 1 | 2 | 3 | 4, t = 0): Emit => ({ t, byte: encodeSwipe(dir, 0, 2), kind: 'commit', dir, tier: 0 });
const upgrade = (dir: 1 | 2 | 3 | 4, t = 0): Emit => ({ t, byte: encodeSwipe(dir, 1, 5), kind: 'upgrade', dir, tier: 1 });

describe('frame input queue', () => {
  it('an upgrade replaces its pending commit', () => {
    const q = new FrameInputQueue();
    q.push(commit(1)); q.push(upgrade(1));
    expect(q.take()).toBe(encodeSwipe(1, 1, 5));
    expect(q.take()).toBe(0);
  });
  it('an upgrade after the commit was sent is queued (the sim upgrades it in startup)', () => {
    const q = new FrameInputQueue();
    q.push(commit(1)); q.take(); q.push(upgrade(1));
    expect(decode(q.take())).toMatchObject({ tier: 1 });
  });
  it('commit then flick go out on consecutive frames', () => {
    const q = new FrameInputQueue();
    q.push(commit(1)); q.push({ t: 0, byte: FLICK, kind: 'flick' });
    expect(q.take()).toBe(encodeSwipe(1, 0, 2));
    expect(q.take()).toBe(FLICK);
  });
  it('never holds more than max entries and emits at most one byte per frame', () => {
    fc.assert(fc.property(fc.array(fc.constantFrom(1, 2, 3, 4) as fc.Arbitrary<1 | 2 | 3 | 4>, { maxLength: 30 }), (dirs) => {
      const q = new FrameInputQueue(4);
      dirs.forEach((d) => q.push(commit(d)));
      expect(q.size).toBeLessThanOrEqual(4);
      let n = 0;
      while (q.take() !== 0) n++;
      expect(n).toBe(Math.min(4, dirs.length));
    }));
  });
});
