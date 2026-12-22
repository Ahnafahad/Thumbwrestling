import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, validateConfig, type MetaConfig } from '../src/config.ts';

describe('config', () => {
  it('the placeholder table is valid', () => {
    expect(validateConfig(DEFAULT_CONFIG)).toEqual([]);
  });
  it('carries the bible values as placeholders (§4.9, §11)', () => {
    const c = DEFAULT_CONFIG;
    expect(c.trophies.byFormat[1]).toMatchObject({ win: 18, loss: -12 });
    expect(c.trophies.byFormat[3]).toMatchObject({ win: 30, loss: -20 });
    expect(c.coins.byFormat[1]).toMatchObject({ win: 20, loss: 8 });
    expect(c.coins.firstWinOfDayBonus).toBe(50);
    expect(c.trophies.protectedTierCount).toBe(3);
    const priced = c.cosmetics.flatMap((x) => (x.price === null ? [] : [x.price]));
    expect(Math.min(...priced)).toBeGreaterThanOrEqual(100);
    expect(Math.max(...priced)).toBeLessThanOrEqual(800);
    expect(c.cosmetics).toHaveLength(24);
    const styleAt = (id: string) => c.trophyRoad.find((m) => m.rewards.some((r) => r.kind === 'style' && r.styleId === id))?.trophies;
    expect([styleAt('quick-slip'), styleAt('heavy-knuckle'), styleAt('trap-artist')]).toEqual([300, 600, 900]);
  });
  it('catches broken tables', () => {
    const broken: MetaConfig = structuredClone(DEFAULT_CONFIG);
    broken.trophies.byFormat[1].loss = 5;
    broken.coins.byFormat[3].win = -1;
    broken.trophies.tiers[2]!.floor = 50;
    broken.cosmetics.push({ ...broken.cosmetics[0]! });
    broken.trophyRoad[0]!.rewards.push({ kind: 'cosmetic', itemId: 'nope' });
    broken.styles = broken.styles.map((s) => ({ ...s, starter: false }));
    const paths = validateConfig(broken).map((i) => i.path);
    expect(paths).toEqual(
      expect.arrayContaining(['trophies.byFormat.1', 'coins.byFormat.3', 'trophies.tiers[2]', 'cosmetics[24].id', 'trophyRoad[0].rewards[1]', 'styles']),
    );
  });
});
