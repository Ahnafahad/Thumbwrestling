/**
 * Economy simulator for the designer: plays N seeded seasons per player profile through the REAL engine
 * API (applyVerifiedResult → claimAllMilestones → purchase) and reports trophy / coin curves.
 *
 * Deterministic: same config + options + seed → byte-identical report.
 *
 * The player profiles below are SIMULATION ASSUMPTIONS about player behaviour, not game design.
 * Edit them freely (or pass your own) to ask "what if".
 */
import { applyVerifiedResult, claimAllMilestones, purchase, type Ctx } from '../src/api.ts';
import type { MatchFormat, MatchOutcome, MetaConfig } from '../src/config.ts';
import { newDeviceIdentity } from '../src/identity.ts';
import { createProfile, type Profile } from '../src/profile.ts';

// ---------------------------------------------------------------- seeded RNG (sfc32)

export type Rng = () => number;

export function rngFromSeed(seed: string): Rng {
  // cyrb128 → sfc32
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < seed.length; i++) {
    const k = seed.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  let a = h1 >>> 0, b = h2 >>> 0, c = h3 >>> 0, d = h4 >>> 0;
  return () => {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

const randInt = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

// ---------------------------------------------------------------- player profiles (assumptions)

export interface PlayerProfile {
  id: string;
  label: string;
  /** Chance the player plays on a given day. */
  activeDayChance: number;
  /** Matches played on an active day (uniform). */
  matchesPerDay: [number, number];
  /** Share of matches played as Bo3. */
  bo3Share: number;
  /** Share of matches ending in a draw. */
  drawRate: number;
  /**
   * Win-rate model.
   * - `fixed`: constant win rate (ignores matchmaking).
   * - `rated`: matchmaking by trophies pushes win rate toward 50% around the player's skill level:
   *   P(win) = 1 / (1 + exp((trophies − skill) / scale)). A player settles near `skill` trophies.
   */
  winModel: { kind: 'fixed'; winRate: number } | { kind: 'rated'; skill: number; scale: number };
  /** What the player does with coins. `cheapest`: buy the cheapest unowned shop item whenever affordable. */
  spend: 'none' | 'cheapest';
}

export const DEFAULT_PLAYER_PROFILES: PlayerProfile[] = [
  { id: 'casual', label: 'Casual (4/day, 60% of days, skill 250)', activeDayChance: 0.6, matchesPerDay: [2, 6], bo3Share: 0.2, drawRate: 0.03, winModel: { kind: 'rated', skill: 250, scale: 120 }, spend: 'cheapest' },
  { id: 'regular', label: 'Regular (10/day, 85% of days, skill 550)', activeDayChance: 0.85, matchesPerDay: [6, 14], bo3Share: 0.35, drawRate: 0.03, winModel: { kind: 'rated', skill: 550, scale: 120 }, spend: 'cheapest' },
  { id: 'heavy', label: 'Heavy (30/day, every day, skill 900)', activeDayChance: 1, matchesPerDay: [20, 40], bo3Share: 0.5, drawRate: 0.03, winModel: { kind: 'rated', skill: 900, scale: 120 }, spend: 'cheapest' },
  { id: 'wr40', label: 'Fixed 40% win rate (10/day)', activeDayChance: 1, matchesPerDay: [10, 10], bo3Share: 0.3, drawRate: 0.03, winModel: { kind: 'fixed', winRate: 0.4 }, spend: 'cheapest' },
  { id: 'wr50', label: 'Fixed 50% win rate (10/day)', activeDayChance: 1, matchesPerDay: [10, 10], bo3Share: 0.3, drawRate: 0.03, winModel: { kind: 'fixed', winRate: 0.5 }, spend: 'cheapest' },
  { id: 'wr60', label: 'Fixed 60% win rate (10/day)', activeDayChance: 1, matchesPerDay: [10, 10], bo3Share: 0.3, drawRate: 0.03, winModel: { kind: 'fixed', winRate: 0.6 }, spend: 'cheapest' },
];

// ---------------------------------------------------------------- simulation

export interface SimOptions {
  /** Seasons (independent simulated players) per profile. */
  seasons: number;
  /** Days per season. */
  days: number;
  seed: string;
  profiles: PlayerProfile[];
}

interface DaySample {
  trophies: number;
  coins: number;
  earned: number;
  matches: number;
  cosmetics: number;
  styles: number;
}

interface SeasonTrace {
  days: DaySample[];
  /** Day (1-based) each milestone was first claimed; absent = never. */
  milestoneDay: Record<string, number>;
}

const DAY_MS = 86_400_000;
const START = Date.UTC(2027, 0, 4, 0, 0, 0);

function winProbability(p: PlayerProfile, trophies: number): number {
  const m = p.winModel;
  if (m.kind === 'fixed') return m.winRate;
  return 1 / (1 + Math.exp((trophies - m.skill) / m.scale));
}

export function simulateSeason(config: MetaConfig, player: PlayerProfile, days: number, rng: Rng, seasonIndex: number): SeasonTrace {
  const idBytes = Uint8Array.from({ length: 10 }, () => randInt(rng, 0, 255));
  const ident = newDeviceIdentity(idBytes, new Uint8Array(32));
  let profile: Profile = createProfile({ playerId: ident.playerId, deviceSecretHash: ident.deviceSecretHash, now: START }, config);
  const trace: SeasonTrace = { days: [], milestoneDay: {} };
  const shop = config.cosmetics.filter((c) => c.price !== null).sort((a, b) => a.price! - b.price! || (a.id < b.id ? -1 : 1));
  let matchN = 0;

  for (let day = 0; day < days; day++) {
    const active = rng() < player.activeDayChance;
    const matches = active ? randInt(rng, player.matchesPerDay[0], player.matchesPerDay[1]) : 0;
    for (let i = 0; i < matches; i++) {
      // spread matches across the waking day (08:00–23:00) so day boundaries fall where players expect
      const now = START + day * DAY_MS + 8 * 3_600_000 + Math.floor(((i + 0.5) / matches) * 15 * 3_600_000);
      const ctx: Ctx = { now, config };
      const format: MatchFormat = rng() < player.bo3Share ? 3 : 1;
      const roll = rng();
      const outcome: MatchOutcome = roll < player.drawRate ? 'draw' : rng() < winProbability(player, profile.trophies) ? 'win' : 'loss';
      const r = applyVerifiedResult(
        profile,
        { matchId: `sim-${seasonIndex}-${String(matchN++).padStart(6, "0")}`, playerId: profile.playerId, mode: 'quick', format, outcome, endedAt: now },
        ctx,
      );
      if (!r.ok) throw new Error(`simulator: ${r.error.code} ${r.error.message}`);
      profile = r.profile;
      if (r.receipt.newlyClaimable.length > 0) {
        const claimed = claimAllMilestones(profile, ctx);
        profile = claimed.profile;
        for (const c of claimed.receipt) trace.milestoneDay[c.milestoneId] ??= day + 1;
      }
      if (player.spend === 'cheapest') {
        for (const item of shop) {
          if (profile.inventory.cosmetics.includes(item.id)) continue;
          if (profile.coins < item.price!) break;
          const b = purchase(profile, { purchaseId: `buy-${seasonIndex}-${matchN}-${item.id}`, itemId: item.id, expectedPrice: item.price }, ctx);
          if (!b.ok) throw new Error(`simulator: ${b.error.code} ${b.error.message}`);
          profile = b.profile;
        }
      }
    }
    trace.days.push({
      trophies: profile.trophies,
      coins: profile.coins,
      earned: profile.coinsEarnedTotal,
      matches: profile.stats.matches,
      cosmetics: profile.inventory.cosmetics.length,
      styles: profile.inventory.styles.length,
    });
  }
  return trace;
}

// ---------------------------------------------------------------- report

export interface Percentiles {
  p10: number;
  p50: number;
  p90: number;
}

export interface ProfileReport {
  id: string;
  label: string;
  /** One row per day: percentiles across seasons. */
  curve: Array<{ day: number } & Record<keyof DaySample, Percentiles>>;
  /** Per milestone: share of seasons that reached it, and the median day it was reached (among those). */
  milestones: Array<{ id: string; trophies: number; reachedShare: number; medianDay: number | null }>;
  shopItems: number;
}

export interface SimReport {
  configVersion: string;
  seed: string;
  seasons: number;
  days: number;
  profiles: ProfileReport[];
}

function percentiles(values: number[]): Percentiles {
  const s = [...values].sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + 0.5))] ?? 0;
  return { p10: at(0.1), p50: at(0.5), p90: at(0.9) };
}

export function runEconomySim(config: MetaConfig, opts: SimOptions): SimReport {
  const profiles = opts.profiles.map((player): ProfileReport => {
    const rng = rngFromSeed(`${opts.seed}/${player.id}`);
    const traces = Array.from({ length: opts.seasons }, (_, i) => simulateSeason(config, player, opts.days, rng, i));
    const curve = Array.from({ length: opts.days }, (_, d) => {
      const row = { day: d + 1 } as { day: number } & Record<keyof DaySample, Percentiles>;
      for (const k of ['trophies', 'coins', 'earned', 'matches', 'cosmetics', 'styles'] as const) row[k] = percentiles(traces.map((t) => t.days[d]![k]));
      return row;
    });
    const milestones = config.trophyRoad.map((m) => {
      const days = traces.flatMap((t) => (t.milestoneDay[m.id] === undefined ? [] : [t.milestoneDay[m.id]!]));
      return { id: m.id, trophies: m.trophies, reachedShare: days.length / traces.length, medianDay: days.length ? percentiles(days).p50 : null };
    });
    return { id: player.id, label: player.label, curve, milestones, shopItems: config.cosmetics.filter((c) => c.price !== null).length };
  });
  return { configVersion: config.configVersion, seed: opts.seed, seasons: opts.seasons, days: opts.days, profiles };
}

/** Markdown summary for humans (the JSON report has every day). */
export function reportToMarkdown(r: SimReport, checkpoints = [1, 3, 7, 14, 30, 60, 90]): string {
  const days = checkpoints.filter((d) => d <= r.days);
  const pct = (p: Percentiles) => `${p.p50} (${p.p10}–${p.p90})`;
  const out: string[] = [
    `# Economy simulation`,
    ``,
    `Config \`${r.configVersion}\` · seed \`${r.seed}\` · ${r.seasons} seasons × ${r.days} days per profile.`,
    `Cells are median (p10–p90) across seasons. Coins = balance after the policy's spending; earned = lifetime coins earned.`,
    ``,
  ];
  for (const p of r.profiles) {
    out.push(`## ${p.label}`, '', `| Day | Matches | Trophies | Coins (balance) | Coins earned | Cosmetics owned | Styles owned |`, `|---|---|---|---|---|---|---|`);
    for (const d of days) {
      const row = p.curve[d - 1]!;
      out.push(`| ${d} | ${pct(row.matches)} | ${pct(row.trophies)} | ${pct(row.coins)} | ${pct(row.earned)} | ${pct(row.cosmetics)} | ${pct(row.styles)} |`);
    }
    out.push('', `Trophy Road: ` + p.milestones.map((m) => `${m.trophies} → ${Math.round(m.reachedShare * 100)}%${m.medianDay ? ` (day ${m.medianDay})` : ''}`).join(' · '), '');
  }
  return out.join('\n');
}
