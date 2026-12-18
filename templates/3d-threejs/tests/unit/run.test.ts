import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { ARENA_HALF, createRun, HIT_PENALTY_SECONDS, startRun, stepRun } from '../../src/rules/run';

describe('gem run rules', () => {
  it('title → playing → over when the timer runs out', () => {
    const s = startRun(createRun(3), 2);
    expect(s.phase).toBe('playing');
    s.hazards = [];
    for (let i = 0; i < 200 && s.phase === 'playing'; i++) stepRun(s, { throttle: 0, steer: 0 }, 0.02);
    expect(s.phase).toBe('over');
  });

  it('forward throttle moves toward -Z; steering right turns clockwise', () => {
    const s = startRun(createRun(1));
    s.hazards = [];
    for (let i = 0; i < 30; i++) stepRun(s, { throttle: 1, steer: 0 }, 1 / 60);
    expect(s.craft.z).toBeLessThan(-0.5);
    for (let i = 0; i < 30; i++) stepRun(s, { throttle: 1, steer: 1 }, 1 / 60);
    expect(s.craft.heading).toBeGreaterThan(0);
    expect(s.craft.x).toBeGreaterThan(0);
  });

  it('collecting a gem scores and adds a second', () => {
    const s = startRun(createRun(1));
    s.hazards = [];
    s.gems[0] = { x: 0, z: 0 };
    const t = s.timeLeft;
    stepRun(s, { throttle: 0, steer: 0 }, 0.01);
    expect(s.score).toBe(1);
    expect(s.timeLeft).toBeGreaterThan(t);
  });

  it('a hazard hit costs time once, then stuns', () => {
    const s = startRun(createRun(1));
    s.hazards = [{ x: 0, z: 0, vx: 0, vz: 0 }];
    const t = s.timeLeft;
    stepRun(s, { throttle: 0, steer: 0 }, 0.01);
    expect(t - s.timeLeft).toBeCloseTo(HIT_PENALTY_SECONDS + 0.01, 3);
    stepRun(s, { throttle: 0, steer: 0 }, 0.01);
    expect(t - s.timeLeft).toBeLessThan(HIT_PENALTY_SECONDS + 0.05);
  });

  it('property: the craft never leaves the arena', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1e6 }), fc.array(fc.tuple(fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true })), { maxLength: 400 }), (seed, inputs) => {
        const s = startRun(createRun(seed), 999);
        for (const [throttle, steer] of inputs) {
          stepRun(s, { throttle, steer }, 1 / 30);
          if (Math.abs(s.craft.x) > ARENA_HALF || Math.abs(s.craft.z) > ARENA_HALF) return false;
        }
        return true;
      }),
      { numRuns: 200 },
    );
  });
});
