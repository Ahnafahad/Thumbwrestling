/**
 * The persisted player profile: plain JSON data, schema-versioned, no PII (bible §13.4, §15.4).
 * PlayerDO stores exactly one of these per player (serializeProfile → SQLite text column).
 */
import { COSMETIC_KINDS, ID_RE, type CosmeticKind, type MetaConfig } from './config.ts';
import { metaError, type MetaError } from './errors.ts';
import { PLAYER_ID_RE } from './identity.ts';
import { CURRENT_SCHEMA_VERSION, migrateProfileData, PROFILE_MIGRATIONS } from './migrations.ts';

export interface LedgerEntry {
  /** `m:<matchId>` for results, `p:<purchaseId>` for purchases. */
  key: string;
  /** Epoch ms the entry counts from (result endedAt, or purchase time). Pruned after the idempotency window. */
  at: number;
  /** What was applied, so a duplicate can return the original outcome. */
  trophies: number;
  coins: number;
  /** Purchases: the item bought, used to detect an id reused for a different item. */
  ref?: string;
}

export interface Profile {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  playerId: string;
  createdAt: number;
  auth: {
    deviceSecretHash: string;
    /** Hash of the current one-time recovery key, or null when no backup code is active. */
    backupKeyHash: string | null;
    backupFailures: number;
    /** Epoch ms until which backup import is locked (0 = not locked). */
    backupLockedUntil: number;
  };
  trophies: number;
  /** Highest trophies ever held; Trophy Road milestones are reached against this. */
  trophiesBest: number;
  coins: number;
  coinsEarnedTotal: number;
  coinsSpentTotal: number;
  daily: {
    /** Day index (see dayIndex) the counters below belong to. */
    day: number;
    firstWinClaimed: boolean;
    matchCoins: number;
  };
  stats: { matches: number; wins: number; losses: number; draws: number };
  /** Claimed milestone ids, sorted. */
  roadClaimed: string[];
  inventory: {
    /** Owned cosmetic ids, sorted. */
    cosmetics: string[];
    /** Owned style ids, sorted. */
    styles: string[];
  };
  equipped: {
    style: string;
    cosmetics: Partial<Record<CosmeticKind, string>>;
  };
  /** Onboarding / settings flags (bible §10, §13.4). Small integers only. */
  flags: Record<string, number>;
  /** Idempotency ledger, oldest first. */
  ledger: LedgerEntry[];
}

export interface NewProfileInput {
  playerId: string;
  deviceSecretHash: string;
  now: number;
}

export function createProfile(input: NewProfileInput, config: MetaConfig): Profile {
  const starters = config.styles.filter((s) => s.starter).map((s) => s.id).sort();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    playerId: input.playerId,
    createdAt: input.now,
    auth: { deviceSecretHash: input.deviceSecretHash, backupKeyHash: null, backupFailures: 0, backupLockedUntil: 0 },
    trophies: 0,
    trophiesBest: 0,
    coins: 0,
    coinsEarnedTotal: 0,
    coinsSpentTotal: 0,
    daily: { day: dayIndex(input.now, config), firstWinClaimed: false, matchCoins: 0 },
    stats: { matches: 0, wins: 0, losses: 0, draws: 0 },
    roadClaimed: [],
    inventory: { cosmetics: [], styles: starters },
    equipped: { style: starters[0]!, cosmetics: {} },
    flags: {},
    ledger: [],
  };
}

/** Day number for first-win-of-day and daily caps, shifted by the configured day start. */
export function dayIndex(now: number, config: MetaConfig): number {
  return Math.floor((now + config.coins.dayStartOffsetMinutes * 60_000) / 86_400_000);
}

// ---------------------------------------------------------------- validation

const HASH_RE = /^[0-9a-f]{64}$/;
export const FLAG_KEY_RE = /^[a-z][a-z0-9_.-]{0,31}$/;
const LEDGER_KEY_RE = /^[mp]:[A-Za-z0-9_-]{8,64}$/;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNat = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
const isSortedUniqueIds = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x, i) => typeof x === 'string' && ID_RE.test(x) && (i === 0 || (v[i - 1] as string) < x));

/**
 * Structural validation of a profile at the current schema version. Returns the first problem found.
 * It checks shape and invariants (non-negative balances, sorted sets, known equipped slots), not
 * whether ids exist in the current config: content can be retired without breaking old profiles.
 */
export function validateProfile(v: unknown): string | null {
  if (!isObj(v)) return 'not an object';
  if (v.schemaVersion !== CURRENT_SCHEMA_VERSION) return 'schemaVersion';
  if (typeof v.playerId !== 'string' || !PLAYER_ID_RE.test(v.playerId)) return 'playerId';
  if (!isNat(v.createdAt)) return 'createdAt';
  const a = v.auth;
  if (!isObj(a)) return 'auth';
  if (typeof a.deviceSecretHash !== 'string' || !HASH_RE.test(a.deviceSecretHash)) return 'auth.deviceSecretHash';
  if (a.backupKeyHash !== null && (typeof a.backupKeyHash !== 'string' || !HASH_RE.test(a.backupKeyHash))) return 'auth.backupKeyHash';
  if (!isNat(a.backupFailures)) return 'auth.backupFailures';
  if (!isNat(a.backupLockedUntil)) return 'auth.backupLockedUntil';
  for (const k of ['trophies', 'trophiesBest', 'coins', 'coinsEarnedTotal', 'coinsSpentTotal'] as const) if (!isNat(v[k])) return k;
  if ((v.trophies as number) > (v.trophiesBest as number)) return 'trophiesBest';
  const d = v.daily;
  if (!isObj(d) || !isInt(d.day) || typeof d.firstWinClaimed !== 'boolean' || !isNat(d.matchCoins)) return 'daily';
  const s = v.stats;
  if (!isObj(s) || !['matches', 'wins', 'losses', 'draws'].every((k) => isNat(s[k]))) return 'stats';
  if ((s.wins as number) + (s.losses as number) + (s.draws as number) !== s.matches) return 'stats.matches';
  if (!isSortedUniqueIds(v.roadClaimed)) return 'roadClaimed';
  const inv = v.inventory;
  if (!isObj(inv) || !isSortedUniqueIds(inv.cosmetics) || !isSortedUniqueIds(inv.styles)) return 'inventory';
  if (inv.styles.length === 0) return 'inventory.styles';
  const eq = v.equipped;
  if (!isObj(eq) || typeof eq.style !== 'string' || !inv.styles.includes(eq.style)) return 'equipped.style';
  if (!isObj(eq.cosmetics)) return 'equipped.cosmetics';
  for (const [slot, id] of Object.entries(eq.cosmetics)) {
    if (!(COSMETIC_KINDS as readonly string[]).includes(slot)) return `equipped.cosmetics.${slot}`;
    if (typeof id !== 'string' || !inv.cosmetics.includes(id)) return `equipped.cosmetics.${slot}`;
  }
  if (!isObj(v.flags)) return 'flags';
  for (const [k, val] of Object.entries(v.flags)) if (!FLAG_KEY_RE.test(k) || !isNat(val) || val > 0x7fffffff) return `flags.${k}`;
  if (!Array.isArray(v.ledger)) return 'ledger';
  const seen = new Set<string>();
  for (const [i, e] of v.ledger.entries()) {
    if (!isObj(e) || typeof e.key !== 'string' || !LEDGER_KEY_RE.test(e.key) || !isNat(e.at) || !isInt(e.trophies) || !isInt(e.coins)) return `ledger[${i}]`;
    if (e.ref !== undefined && (typeof e.ref !== 'string' || !ID_RE.test(e.ref))) return `ledger[${i}].ref`;
    if (seen.has(e.key)) return `ledger[${i}] duplicate`;
    seen.add(e.key);
  }
  return null;
}

// ---------------------------------------------------------------- persistence

export function serializeProfile(p: Profile): string {
  return JSON.stringify(p);
}

export type LoadResult = { ok: true; profile: Profile; migratedFrom: number | null } | { ok: false; error: MetaError };

/**
 * Parse → read version → refuse newer → migrate step by step → validate. Never half-loads.
 */
export function deserializeProfile(text: string): LoadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: metaError('CORRUPT_PROFILE', 'profile is not valid JSON') };
  }
  const migrated = migrateProfileData(raw, PROFILE_MIGRATIONS, CURRENT_SCHEMA_VERSION);
  if (!migrated.ok) return migrated;
  const problem = validateProfile(migrated.data);
  if (problem) return { ok: false, error: metaError('CORRUPT_PROFILE', `invalid profile field: ${problem}`, { path: problem }) };
  return { ok: true, profile: migrated.data as unknown as Profile, migratedFrom: migrated.from === CURRENT_SCHEMA_VERSION ? null : migrated.from };
}
