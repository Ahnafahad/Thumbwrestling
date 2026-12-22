import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/config.ts';
import { DEFAULT_PLAYER_PROFILES, rngFromSeed, runEconomySim } from '../tools/econ-sim.ts';

const small = { seasons: 4, days: 10, profiles: DEFAULT_PLAYER_PROFILES.filter((p) => ['casual', 'wr50'].includes(p.id)) };

describe('economy simulator', () => {
  it('is deterministic for a seed and differs across seeds', () => {
    const a = runEconomySim(DEFAULT_CONFIG, { ...small, seed: 's1' });
    const b = runEconomySim(DEFAULT_CONFIG, { ...small, seed: 's1' });
    const c = runEconomySim(DEFAULT_CONFIG, { ...small, seed: 's2' });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });
  it('curves are monotone where they must be and never negative', () => {
    const r = runEconomySim(DEFAULT_CONFIG, { ...small, seed: 'mono' });
    for (const p of r.profiles) {
      for (let d = 0; d < p.curve.length; d++) {
        const row = p.curve[d]!;
        expect(row.coins.p10).toBeGreaterThanOrEqual(0);
        expect(row.trophies.p10).toBeGreaterThanOrEqual(0);
        if (d > 0) expect(row.earned.p50).toBeGreaterThanOrEqual(p.curve[d - 1]!.earned.p50);
      }
    }
  });
  it('rng is uniform-ish', () => {
    const rng = rngFromSeed('u');
    let sum = 0;
    for (let i = 0; i < 10_000; i++) sum += rng();
    expect(sum / 10_000).toBeGreaterThan(0.48);
    expect(sum / 10_000).toBeLessThan(0.52);
  });
});
