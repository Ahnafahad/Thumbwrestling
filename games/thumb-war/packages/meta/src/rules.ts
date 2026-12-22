/**
 * Pure economy arithmetic. No profile mutation here: api.ts composes these into operations.
 */
import type { MatchFormat, MatchMode, MatchOutcome, MetaConfig, Milestone } from './config.ts';

/** Index of the tier containing `trophies` (largest floor <= trophies). */
export function tierIndex(trophies: number, config: MetaConfig): number {
  const tiers = config.trophies.tiers;
  let idx = 0;
  for (let i = 0; i < tiers.length; i++) if (tiers[i]!.floor <= trophies) idx = i;
  return idx;
}

/**
 * The lowest trophy count a loss can take you to from `trophies`:
 * the current tier's floor inside the first `protectedTierCount` tiers (beginner protection), else 0.
 */
export function trophyFloor(trophies: number, config: MetaConfig): number {
  const idx = tierIndex(trophies, config);
  return idx < config.trophies.protectedTierCount ? config.trophies.tiers[idx]!.floor : 0;
}

export interface TrophyChange {
  /** Raw table value for this result. */
  base: number;
  /** What was actually applied after protection and floors (`after - before`). */
  applied: number;
  after: number;
  /** True if a floor or loss protection reduced the loss. */
  protectedLoss: boolean;
}

export function trophyChange(
  before: number,
  format: MatchFormat,
  outcome: MatchOutcome,
  opts: { noTrophyLoss: boolean },
  config: MetaConfig,
): TrophyChange {
  const base = config.trophies.byFormat[format][outcome];
  if (base >= 0) {
    const after = Math.min(before + base, config.coins.maxBalance);
    return { base, applied: after - before, after, protectedLoss: false };
  }
  if (opts.noTrophyLoss) return { base, applied: 0, after: before, protectedLoss: true };
  const floor = Math.min(trophyFloor(before, config), before);
  const after = Math.max(before + base, floor, 0);
  return { base, applied: after - before, after, protectedLoss: after !== before + base };
}

export interface CoinPayout {
  /** Match coins after the daily cap. */
  match: number;
  /** First-win-of-day bonus (0 unless this is the first win of the day). */
  firstWinBonus: number;
  /** True if the daily cap reduced the match coins. */
  capped: boolean;
}

export function coinPayout(
  format: MatchFormat,
  outcome: MatchOutcome,
  daily: { firstWinClaimed: boolean; matchCoins: number },
  config: MetaConfig,
): CoinPayout {
  const base = config.coins.byFormat[format][outcome];
  const cap = config.coins.dailyMatchCoinCap;
  const match = cap === null ? base : Math.max(0, Math.min(base, cap - daily.matchCoins));
  const firstWinBonus = outcome === 'win' && !daily.firstWinClaimed ? config.coins.firstWinOfDayBonus : 0;
  return { match, firstWinBonus, capped: match < base };
}

export const modeRules = (mode: MatchMode, config: MetaConfig) => config.modes[mode];

/** Milestones reached (by best-ever trophies) but not yet claimed, in road order. */
export function claimableMilestones(trophiesBest: number, claimed: readonly string[], config: MetaConfig): Milestone[] {
  return config.trophyRoad.filter((m) => m.trophies <= trophiesBest && !claimed.includes(m.id));
}

/** Adds to a balance without exceeding the configured ceiling. */
export const addCapped = (balance: number, amount: number, config: MetaConfig): number =>
  Math.min(balance + amount, config.coins.maxBalance);

/** Inserts into a sorted unique id list (returns a new list). */
export function insertSorted(list: readonly string[], id: string): string[] {
  if (list.includes(id)) return [...list];
  return [...list, id].sort();
}
