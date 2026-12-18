import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { ARENA, createRun, PLAYER_RADIUS, startRun, stepRun, type RunState } from '../../src/rules/run';

const playing = (seed = 1, lives = 3) => startRun(createRun(seed, lives));

describe('run rules', () => {
  it('starts on the title screen and begins on start', () => {
    const s = createRun(7);
    expect(s.phase).toBe('title');
    const p = startRun(s);
    expect(p.phase).toBe('playing');
    expect(p.orbs.length).toBeGreaterThan(0);
    expect(p.hazards.length).toBe(1);
  });

  it('is deterministic for the same seed and inputs', () => {
    const run = (seed: number) => {
      const s = playing(seed);
      for (let i = 0; i < 600; i++) stepRun(s, { dx: Math.sin(i / 20), dy: Math.cos(i / 31) }, 1 / 60);
      return JSON.stringify({ ...s, events: [] });
    };
    expect(run(42)).toBe(run(42));
    expect(run(42)).not.toBe(run(43));
  });

  it('collecting an orb increases score and respawns it', () => {
    const s = playing();
    s.orbs[0] = { x: s.player.x + 5, y: s.player.y };
    const before = s.orbs.length;
    stepRun(s, { dx: 0, dy: 0 }, 1 / 60);
    expect(s.score).toBe(1);
    expect(s.orbs.length).toBe(before);
    expect(s.events.some((e) => e.type === 'collect')).toBe(true);
  });

  it('a hazard hit costs a life and grants invulnerability; last life ends the run', () => {
    const s = playing(1, 2);
    const hit = (st: RunState) => {
      st.hazards[0].x = st.player.x;
      st.hazards[0].y = st.player.y;
      st.hazards[0].vx = st.hazards[0].vy = 0;
      stepRun(st, { dx: 0, dy: 0 }, 1 / 60);
    };
    hit(s);
    expect(s.lives).toBe(1);
    hit(s); // invulnerable: no second hit
    expect(s.lives).toBe(1);
    for (let i = 0; i < 120; i++) stepRun(s, { dx: 0, dy: 0 }, 1 / 60);
    hit(s);
    expect(s.phase).toBe('over');
    stepRun(s, { dx: 1, dy: 0 }, 1 / 60);
    expect(s.time).toBeGreaterThan(0); // frozen after game over
  });

  it('restart resets score and lives but keeps best', () => {
    const s = playing();
    s.score = 9;
    s.best = 9;
    s.phase = 'over';
    const r = startRun(s);
    expect(r.score).toBe(0);
    expect(r.lives).toBe(3);
    expect(r.best).toBe(9);
  });

  it('property: player and hazards never leave the arena, whatever the input', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1e6 }),
        fc.array(fc.record({ dx: fc.double({ min: -1, max: 1, noNaN: true }), dy: fc.double({ min: -1, max: 1, noNaN: true }), dt: fc.double({ min: 0, max: 0.5, noNaN: true }) }), { maxLength: 300 }),
        (seed, inputs) => {
          const s = playing(seed, 99);
          for (const i of inputs) {
            stepRun(s, i, i.dt);
            if (s.player.x < PLAYER_RADIUS || s.player.x > ARENA.width - PLAYER_RADIUS) return false;
            if (s.player.y < PLAYER_RADIUS || s.player.y > ARENA.height - PLAYER_RADIUS) return false;
            if (s.hazards.some((h) => h.x < 0 || h.x > ARENA.width || h.y < 0 || h.y > ARENA.height)) return false;
          }
          return true;
        },
      ),
      { numRuns: 200 },
    );
  });
});
