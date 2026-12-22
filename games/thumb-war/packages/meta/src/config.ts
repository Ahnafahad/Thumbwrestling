/**
 * Every economy / progression number lives here.
 *
 * Anything marked [DESIGN] is a PLACEHOLDER taken from the game bible (§4.9, §11) or, where the
 * bible is silent, a conservative engine default. The designer owns these values; the engine only
 * guarantees that whatever is configured is applied safely (no negative balances, no double pays).
 *
 * The engine never hard-codes a number from this file: tests and the economy simulator take a
 * `MetaConfig` so the designer can swap in a new table without touching code.
 */

export type MatchFormat = 1 | 3;
export type MatchOutcome = 'win' | 'loss' | 'draw';
/** Where a verified result came from. The server decides; the client never does. */
export type MatchMode = 'quick' | 'friend' | 'ai';

export const COSMETIC_KINDS = ['wrap', 'mask', 'ring', 'nail', 'trail', 'arena'] as const;
export type CosmeticKind = (typeof COSMETIC_KINDS)[number];

export interface OutcomeTable {
  win: number;
  loss: number;
  draw: number;
}

export interface ModeRules {
  /** Does this mode move trophies? */
  trophies: boolean;
  /** Does this mode pay Grip Coins (including first-win-of-day)? */
  coins: boolean;
}

export interface TrophyTier {
  id: string;
  /** Trophies at which this tier starts. Tiers are sorted ascending by floor; the first floor is 0. */
  floor: number;
}

export type Reward =
  | { kind: 'coins'; amount: number }
  | { kind: 'cosmetic'; itemId: string }
  | { kind: 'style'; styleId: string };

export interface Milestone {
  id: string;
  /** Reached when the player's best-ever trophy count is >= this. Losing trophies never un-reaches it. */
  trophies: number;
  rewards: Reward[];
}

export interface CosmeticDef {
  id: string;
  kind: CosmeticKind;
  /** Grip Coin price, or null if not sold in the shop (e.g. Trophy Road exclusive). */
  price: number | null;
}

export interface StyleDef {
  id: string;
  /** Owned from profile creation. Otherwise unlocked by a Trophy Road `style` reward. */
  starter: boolean;
}

export interface MetaConfig {
  /** Bump whenever a number changes, so receipts and simulation reports say which table they used. */
  configVersion: string;

  trophies: {
    /** [DESIGN] bible §4.9 / §11.1: Bo1 +18/−12, Bo3 +30/−20. Draw value not in the bible: 0. */
    byFormat: Record<MatchFormat, OutcomeTable>;
    /** [DESIGN] Tier floors. Bible: "a Trophy Road tier floor"; placeholder = a tier every 100. */
    tiers: TrophyTier[];
    /** [DESIGN] bible §11.1: losses can't drop you below your tier floor in the first 3 tiers. */
    protectedTierCount: number;
  };

  coins: {
    /** [DESIGN] bible §11.2: win 20, loss 8. Draw not in the bible: placeholder = loss value. Same for Bo1/Bo3 in the bible. */
    byFormat: Record<MatchFormat, OutcomeTable>;
    /** [DESIGN] bible §11.2: first win of the day +50. */
    firstWinOfDayBonus: number;
    /** [DESIGN] Not in the bible. Optional anti-farm cap on match coins per day (bonus excluded). null = no cap. */
    dailyMatchCoinCap: number | null;
    /** [DESIGN] Where the "day" for first-win-of-day starts, as minutes east of UTC. 0 = UTC midnight. */
    dayStartOffsetMinutes: number;
    /** Hard ceiling on any balance, so arithmetic can never leave safe-integer range. */
    maxBalance: number;
  };

  /**
   * [DESIGN] Which modes pay. Bible: trophies come from ranked Quick Match. Friend and vs-AI rewards are
   * not specified; the placeholder is the conservative one (friends can trade wins, AI can be farmed).
   */
  modes: Record<MatchMode, ModeRules>;

  /** [DESIGN] bible §11.1: "Trophy Road milestones every 100 grant coins, cosmetics and style unlocks". */
  trophyRoad: Milestone[];

  /** [DESIGN] bible §11.4: launch set ≈ 24 cosmetics; §11.2: shop prices 100–800. Ids/prices are placeholders. */
  cosmetics: CosmeticDef[];

  /** [DESIGN] bible §11.3. Unlock thresholds come from which milestone grants the style. */
  styles: StyleDef[];

  /** Server-side limits (security, not design). */
  limits: {
    /**
     * How long a processed match/purchase id is remembered for idempotency. Results whose `endedAt` is
     * older than this are refused (RESULT_EXPIRED), so a forgotten id can never be paid again.
     */
    idempotencyWindowMs: number;
    /** Hard cap on remembered ids; past it new operations are refused (LEDGER_FULL) rather than forgetting one. */
    maxLedgerEntries: number;
    /** Allowed clock skew for results stamped slightly in the future. */
    maxFutureSkewMs: number;
    /** Backup-code import: failed attempts before a lockout, and its length. */
    backupMaxFailures: number;
    backupLockoutMs: number;
    /** Onboarding / settings flags stored in the profile. */
    maxFlags: number;
  };
}

const tiersEvery100 = (count: number): TrophyTier[] =>
  Array.from({ length: count }, (_, i) => ({ id: `tier-${i + 1}`, floor: i * 100 }));

/** The bible's current values as placeholders. */
export const DEFAULT_CONFIG: MetaConfig = {
  configVersion: 'bible-v1.3-placeholder',
  trophies: {
    byFormat: {
      1: { win: 18, loss: -12, draw: 0 },
      3: { win: 30, loss: -20, draw: 0 },
    },
    tiers: tiersEvery100(11), // [DESIGN] 0, 100, … 1000
    protectedTierCount: 3, // [DESIGN]
  },
  coins: {
    byFormat: {
      1: { win: 20, loss: 8, draw: 8 },
      3: { win: 20, loss: 8, draw: 8 },
    },
    firstWinOfDayBonus: 50, // [DESIGN]
    dailyMatchCoinCap: null, // [DESIGN]
    dayStartOffsetMinutes: 0, // [DESIGN]
    maxBalance: 1_000_000_000,
  },
  modes: {
    quick: { trophies: true, coins: true }, // [DESIGN]
    friend: { trophies: false, coins: false }, // [DESIGN] placeholder, bible silent
    ai: { trophies: false, coins: false }, // [DESIGN] placeholder, bible silent
  },
  // [DESIGN] every reward below is a placeholder; only the 300/600/900 style unlocks come from §11.3.
  trophyRoad: [
    { id: 'road-100', trophies: 100, rewards: [{ kind: 'coins', amount: 100 }] },
    { id: 'road-200', trophies: 200, rewards: [{ kind: 'cosmetic', itemId: 'wrap-road' }] },
    { id: 'road-300', trophies: 300, rewards: [{ kind: 'style', styleId: 'quick-slip' }] },
    { id: 'road-400', trophies: 400, rewards: [{ kind: 'coins', amount: 150 }] },
    { id: 'road-500', trophies: 500, rewards: [{ kind: 'cosmetic', itemId: 'mask-road' }] },
    { id: 'road-600', trophies: 600, rewards: [{ kind: 'style', styleId: 'heavy-knuckle' }] },
    { id: 'road-700', trophies: 700, rewards: [{ kind: 'coins', amount: 200 }] },
    { id: 'road-800', trophies: 800, rewards: [{ kind: 'cosmetic', itemId: 'trail-road' }] },
    { id: 'road-900', trophies: 900, rewards: [{ kind: 'style', styleId: 'trap-artist' }] },
    { id: 'road-1000', trophies: 1000, rewards: [{ kind: 'coins', amount: 300 }, { kind: 'cosmetic', itemId: 'arena-road' }] },
  ],
  // [DESIGN] 24-item launch set per §11.4 counts (6 wraps, 6 masks, 4 rings, 4 nail art, 2 trails, 2 arenas),
  // with one of each road-exclusive kind replacing a shop item. Prices spread across 100–800.
  cosmetics: [
    ...priced('wrap', [100, 150, 200, 300, 400]),
    { id: 'wrap-road', kind: 'wrap', price: null },
    ...priced('mask', [200, 300, 400, 500, 800]),
    { id: 'mask-road', kind: 'mask', price: null },
    ...priced('ring', [150, 250, 350, 600]),
    ...priced('nail', [100, 200, 300, 500]),
    ...priced('trail', [700]),
    { id: 'trail-road', kind: 'trail', price: null },
    ...priced('arena', [800]),
    { id: 'arena-road', kind: 'arena', price: null },
  ],
  styles: [
    { id: 'classic', starter: true },
    { id: 'quick-slip', starter: false },
    { id: 'heavy-knuckle', starter: false },
    { id: 'trap-artist', starter: false },
  ],
  limits: {
    idempotencyWindowMs: 14 * 24 * 60 * 60 * 1000,
    maxLedgerEntries: 10_000, // worst case ~122 B per entry → ~1.2 MB, under the DO 2 MB value limit
    maxFutureSkewMs: 5 * 60 * 1000,
    backupMaxFailures: 5,
    backupLockoutMs: 60 * 60 * 1000,
    maxFlags: 64,
  },
};

function priced(kind: CosmeticKind, prices: number[]): CosmeticDef[] {
  return prices.map((price, i) => ({ id: `${kind}-${String(i + 1).padStart(2, '0')}`, kind, price }));
}

/** A config problem found by {@link validateConfig}. */
export interface ConfigIssue {
  path: string;
  message: string;
}

/**
 * Checks a config is internally consistent. Run it in CI on the designer's table and at server start-up:
 * a broken table must fail loudly, never pay out wrongly.
 */
export function validateConfig(c: MetaConfig): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  const bad = (path: string, message: string) => issues.push({ path, message });
  const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n);

  for (const f of [1, 3] as const) {
    const t = c.trophies.byFormat[f];
    const k = c.coins.byFormat[f];
    if (!t || !isInt(t.win) || !isInt(t.loss) || !isInt(t.draw)) bad(`trophies.byFormat.${f}`, 'must be integers');
    else if (t.win < 0 || t.loss > 0) bad(`trophies.byFormat.${f}`, 'win must be >= 0 and loss <= 0');
    if (!k || ![k.win, k.loss, k.draw].every((n) => isInt(n) && n >= 0)) bad(`coins.byFormat.${f}`, 'must be non-negative integers');
  }
  const tiers = c.trophies.tiers;
  if (tiers.length === 0 || tiers[0]!.floor !== 0) bad('trophies.tiers', 'first tier floor must be 0');
  for (let i = 1; i < tiers.length; i++) {
    if (!isInt(tiers[i]!.floor) || tiers[i]!.floor <= tiers[i - 1]!.floor) bad(`trophies.tiers[${i}]`, 'floors must be strictly ascending integers');
  }
  if (!isInt(c.trophies.protectedTierCount) || c.trophies.protectedTierCount < 0) bad('trophies.protectedTierCount', 'must be a non-negative integer');
  if (!isInt(c.coins.firstWinOfDayBonus) || c.coins.firstWinOfDayBonus < 0) bad('coins.firstWinOfDayBonus', 'must be a non-negative integer');
  if (c.coins.dailyMatchCoinCap !== null && (!isInt(c.coins.dailyMatchCoinCap) || c.coins.dailyMatchCoinCap < 0)) bad('coins.dailyMatchCoinCap', 'must be null or a non-negative integer');
  if (!isInt(c.coins.dayStartOffsetMinutes) || Math.abs(c.coins.dayStartOffsetMinutes) >= 24 * 60) bad('coins.dayStartOffsetMinutes', 'must be an integer in (-1440, 1440)');
  if (!isInt(c.coins.maxBalance) || c.coins.maxBalance <= 0) bad('coins.maxBalance', 'must be a positive safe integer');

  const cosmeticIds = new Set<string>();
  for (const [i, item] of c.cosmetics.entries()) {
    if (!ID_RE.test(item.id)) bad(`cosmetics[${i}].id`, 'invalid id');
    if (cosmeticIds.has(item.id)) bad(`cosmetics[${i}].id`, `duplicate id ${item.id}`);
    cosmeticIds.add(item.id);
    if (!(COSMETIC_KINDS as readonly string[]).includes(item.kind)) bad(`cosmetics[${i}].kind`, 'unknown kind');
    if (item.price !== null && (!isInt(item.price) || item.price <= 0)) bad(`cosmetics[${i}].price`, 'must be null or a positive integer');
  }
  const styleIds = new Set<string>();
  for (const [i, s] of c.styles.entries()) {
    if (!ID_RE.test(s.id)) bad(`styles[${i}].id`, 'invalid id');
    if (styleIds.has(s.id)) bad(`styles[${i}].id`, `duplicate id ${s.id}`);
    styleIds.add(s.id);
  }
  if (!c.styles.some((s) => s.starter)) bad('styles', 'at least one starter style is required');

  const milestoneIds = new Set<string>();
  let prev = 0;
  for (const [i, m] of c.trophyRoad.entries()) {
    if (!ID_RE.test(m.id)) bad(`trophyRoad[${i}].id`, 'invalid id');
    if (milestoneIds.has(m.id)) bad(`trophyRoad[${i}].id`, `duplicate id ${m.id}`);
    milestoneIds.add(m.id);
    if (!isInt(m.trophies) || m.trophies <= prev) bad(`trophyRoad[${i}].trophies`, 'must be strictly ascending positive integers');
    prev = m.trophies;
    for (const [j, r] of m.rewards.entries()) {
      const p = `trophyRoad[${i}].rewards[${j}]`;
      if (r.kind === 'coins' && (!isInt(r.amount) || r.amount <= 0)) bad(p, 'coin amount must be a positive integer');
      if (r.kind === 'cosmetic' && !cosmeticIds.has(r.itemId)) bad(p, `unknown cosmetic ${r.itemId}`);
      if (r.kind === 'style' && !styleIds.has(r.styleId)) bad(p, `unknown style ${r.styleId}`);
    }
  }
  const l = c.limits;
  for (const key of ['idempotencyWindowMs', 'maxLedgerEntries', 'maxFutureSkewMs', 'backupMaxFailures', 'backupLockoutMs', 'maxFlags'] as const) {
    if (!isInt(l[key]) || l[key] <= 0) bad(`limits.${key}`, 'must be a positive integer');
  }
  return issues;
}

/** Item / style / milestone id syntax. */
export const ID_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;
