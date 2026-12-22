/**
 * Server-side API for apps/server's PlayerDO. Every function is pure: it takes the stored profile, an
 * UNTRUSTED request body (`unknown`) and a context, and returns a new profile plus a receipt, or an
 * error. Inputs are never mutated. The DO persists `profile` whenever it is present in the result.
 *
 * Idempotency: results are keyed by match id, purchases by a client-chosen purchase id. A replayed or
 * duplicated request returns `{ ok: true, duplicate: true }` with the profile unchanged, so retries are
 * safe and nothing pays twice. Results older than the idempotency window are refused outright, so an
 * id that has been pruned from the ledger can never be paid again either.
 */
import { COSMETIC_KINDS, ID_RE, type CosmeticKind, type MatchFormat, type MatchMode, type MatchOutcome, type MetaConfig, type Reward } from './config.ts';
import { metaError, type MetaError } from './errors.ts';
import { formatBackupCode, hashBackupKey, hashDeviceSecret, parseBackupCode, PLAYER_ID_RE, timingSafeEqualHex } from './identity.ts';
import { dayIndex, FLAG_KEY_RE, type LedgerEntry, type Profile } from './profile.ts';
import { addCapped, claimableMilestones, coinPayout, insertSorted, trophyChange, type CoinPayout, type TrophyChange } from './rules.ts';

export interface Ctx {
  /** Server time, epoch ms. The only clock the engine sees. */
  now: number;
  config: MetaConfig;
}

export type OpOk<R> = { ok: true; profile: Profile; receipt: R; duplicate: boolean };
/** `profile` is set when the failure itself changed state that must be persisted (backup lockout counters). */
export type OpErr = { ok: false; error: MetaError; profile?: Profile };
export type OpResult<R> = OpOk<R> | OpErr;

const fail = (code: MetaError['code'], message: string, detail?: MetaError['detail']): OpErr => ({ ok: false, error: metaError(code, message, detail) });
const invalid = (path: string, message = 'invalid'): OpErr => fail('INVALID_INPUT', `${path}: ${message}`, { path });
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNat = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

/** Match and purchase ids: url-safe, 8–64 chars (UUIDs, nanoids, room ids all fit). */
export const OP_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const HASH_RE = /^[0-9a-f]{64}$/;

// ---------------------------------------------------------------- ledger helpers

function pruneLedger(p: Profile, ctx: Ctx): void {
  const cutoff = ctx.now - ctx.config.limits.idempotencyWindowMs;
  if (p.ledger.length && p.ledger[0]!.at < cutoff) p.ledger = p.ledger.filter((e) => e.at >= cutoff);
}

const findEntry = (p: Profile, key: string): LedgerEntry | undefined => p.ledger.find((e) => e.key === key);

function appendEntry(p: Profile, e: LedgerEntry): void {
  // keep sorted by `at` so pruning from the front stays correct when results arrive out of order
  let i = p.ledger.length;
  while (i > 0 && p.ledger[i - 1]!.at > e.at) i--;
  p.ledger.splice(i, 0, e);
}

function rollDaily(p: Profile, ctx: Ctx): void {
  const day = dayIndex(ctx.now, ctx.config);
  if (day !== p.daily.day) p.daily = { day, firstWinClaimed: false, matchCoins: 0 };
}

function begin(profile: Profile, ctx: Ctx): Profile {
  const p = structuredClone(profile);
  pruneLedger(p, ctx);
  return p;
}

// ---------------------------------------------------------------- results

/** What the verifier (bible §14) hands to PlayerDO after re-simulating a match. */
export interface VerifiedResult {
  matchId: string;
  playerId: string;
  mode: MatchMode;
  format: MatchFormat;
  outcome: MatchOutcome;
  /** Match end, epoch ms, from the server's own match record (never from the client). */
  endedAt: number;
  /** Set by the server when the player must not lose trophies (e.g. opponent disconnected in the first 5 s, §14). */
  noTrophyLoss?: boolean;
}

export interface ResultReceipt {
  matchId: string;
  trophiesDelta: number;
  coinsDelta: number;
  trophies: number;
  coins: number;
  /** Breakdown; null when this is a duplicate (the original breakdown was already returned once). */
  detail: { trophy: TrophyChange | null; coins: CoinPayout | null } | null;
  /** Milestones that became claimable because of this result. */
  newlyClaimable: string[];
}

export function parseVerifiedResult(v: unknown): VerifiedResult | OpErr {
  if (!isObj(v)) return invalid('result', 'must be an object');
  if (typeof v.matchId !== 'string' || !OP_ID_RE.test(v.matchId)) return invalid('matchId');
  if (typeof v.playerId !== 'string' || !PLAYER_ID_RE.test(v.playerId)) return invalid('playerId');
  if (v.mode !== 'quick' && v.mode !== 'friend' && v.mode !== 'ai') return invalid('mode');
  if (v.format !== 1 && v.format !== 3) return invalid('format');
  if (v.outcome !== 'win' && v.outcome !== 'loss' && v.outcome !== 'draw') return invalid('outcome');
  if (!isNat(v.endedAt)) return invalid('endedAt');
  if (v.noTrophyLoss !== undefined && typeof v.noTrophyLoss !== 'boolean') return invalid('noTrophyLoss');
  return {
    matchId: v.matchId,
    playerId: v.playerId,
    mode: v.mode,
    format: v.format,
    outcome: v.outcome,
    endedAt: v.endedAt,
    ...(v.noTrophyLoss ? { noTrophyLoss: true } : {}),
  };
}

export function applyVerifiedResult(profile: Profile, input: unknown, ctx: Ctx): OpResult<ResultReceipt> {
  const r = parseVerifiedResult(input);
  if ('ok' in r) return r;
  if (r.playerId !== profile.playerId) return fail('WRONG_PLAYER', 'result is for another player');

  const p = begin(profile, ctx);
  const key = `m:${r.matchId}`;
  const prior = findEntry(p, key);
  if (prior) {
    return {
      ok: true,
      duplicate: true,
      profile: structuredClone(profile),
      receipt: { matchId: r.matchId, trophiesDelta: prior.trophies, coinsDelta: prior.coins, trophies: profile.trophies, coins: profile.coins, detail: null, newlyClaimable: [] },
    };
  }
  const { limits } = ctx.config;
  if (r.endedAt < ctx.now - limits.idempotencyWindowMs) return fail('RESULT_EXPIRED', 'result is older than the idempotency window');
  if (r.endedAt > ctx.now + limits.maxFutureSkewMs) return fail('RESULT_FROM_FUTURE', 'result ends in the future');
  if (p.ledger.length >= limits.maxLedgerEntries) return fail('LEDGER_FULL', 'too many recent operations');

  rollDaily(p, ctx);
  const rules = ctx.config.modes[r.mode];
  const beforeClaimable = claimableMilestones(p.trophiesBest, p.roadClaimed, ctx.config).map((m) => m.id);

  let trophy: TrophyChange | null = null;
  if (rules.trophies) {
    trophy = trophyChange(p.trophies, r.format, r.outcome, { noTrophyLoss: r.noTrophyLoss === true }, ctx.config);
    p.trophies = trophy.after;
    p.trophiesBest = Math.max(p.trophiesBest, p.trophies);
  }
  let coins: CoinPayout | null = null;
  let coinsDelta = 0;
  if (rules.coins) {
    coins = coinPayout(r.format, r.outcome, p.daily, ctx.config);
    const before = p.coins;
    p.coins = addCapped(p.coins, coins.match + coins.firstWinBonus, ctx.config);
    coinsDelta = p.coins - before;
    p.coinsEarnedTotal = addCapped(p.coinsEarnedTotal, coinsDelta, ctx.config);
    p.daily.matchCoins += coins.match;
    if (coins.firstWinBonus > 0) p.daily.firstWinClaimed = true;
  }
  p.stats.matches++;
  if (r.outcome === 'win') p.stats.wins++;
  else if (r.outcome === 'loss') p.stats.losses++;
  else p.stats.draws++;

  const trophiesDelta = trophy?.applied ?? 0;
  appendEntry(p, { key, at: r.endedAt, trophies: trophiesDelta, coins: coinsDelta });
  const newlyClaimable = claimableMilestones(p.trophiesBest, p.roadClaimed, ctx.config)
    .map((m) => m.id)
    .filter((id) => !beforeClaimable.includes(id));
  return {
    ok: true,
    duplicate: false,
    profile: p,
    receipt: { matchId: r.matchId, trophiesDelta, coinsDelta, trophies: p.trophies, coins: p.coins, detail: { trophy, coins }, newlyClaimable },
  };
}

// ---------------------------------------------------------------- shop

export interface PurchaseRequest {
  /** Client-generated idempotency key (e.g. crypto.randomUUID()). Retries reuse it. */
  purchaseId: string;
  itemId: string;
  /** The price the client showed. A mismatch means the table changed: refuse rather than surprise. */
  expectedPrice: number;
}

export interface PurchaseReceipt {
  purchaseId: string;
  itemId: string;
  price: number;
  coins: number;
}

export function purchase(profile: Profile, input: unknown, ctx: Ctx): OpResult<PurchaseReceipt> {
  if (!isObj(input)) return invalid('purchase', 'must be an object');
  const { purchaseId, itemId, expectedPrice } = input;
  if (typeof purchaseId !== 'string' || !OP_ID_RE.test(purchaseId)) return invalid('purchaseId');
  if (typeof itemId !== 'string' || !ID_RE.test(itemId)) return invalid('itemId');
  if (!isNat(expectedPrice)) return invalid('expectedPrice');

  const p = begin(profile, ctx);
  const key = `p:${purchaseId}`;
  const prior = findEntry(p, key);
  if (prior) {
    if (prior.ref !== itemId) return fail('IDEMPOTENCY_CONFLICT', 'purchaseId was already used for another item');
    return { ok: true, duplicate: true, profile: structuredClone(profile), receipt: { purchaseId, itemId, price: -prior.coins, coins: profile.coins } };
  }
  const item = ctx.config.cosmetics.find((c) => c.id === itemId);
  if (!item) return fail('UNKNOWN_ITEM', `no item ${itemId}`);
  if (item.price === null) return fail('NOT_FOR_SALE', `${itemId} is not sold in the shop`);
  if (p.inventory.cosmetics.includes(itemId)) return fail('ALREADY_OWNED', `${itemId} is already owned`);
  if (expectedPrice !== item.price) return fail('PRICE_CHANGED', 'price changed', { price: item.price });
  if (p.coins < item.price) return fail('INSUFFICIENT_COINS', 'not enough Grip Coins', { price: item.price, coins: p.coins });
  if (p.ledger.length >= ctx.config.limits.maxLedgerEntries) return fail('LEDGER_FULL', 'too many recent operations');

  p.coins -= item.price;
  p.coinsSpentTotal = addCapped(p.coinsSpentTotal, item.price, ctx.config);
  p.inventory.cosmetics = insertSorted(p.inventory.cosmetics, itemId);
  appendEntry(p, { key, at: ctx.now, trophies: 0, coins: -item.price, ref: itemId });
  return { ok: true, duplicate: false, profile: p, receipt: { purchaseId, itemId, price: item.price, coins: p.coins } };
}

// ---------------------------------------------------------------- trophy road

export interface MilestoneReceipt {
  milestoneId: string;
  granted: Reward[];
  /** Rewards not applied because the player already owned them (no compensation: a [DESIGN] question). */
  alreadyOwned: Reward[];
  coins: number;
}

function grant(p: Profile, rewards: Reward[], ctx: Ctx): { granted: Reward[]; alreadyOwned: Reward[] } {
  const granted: Reward[] = [];
  const alreadyOwned: Reward[] = [];
  for (const r of rewards) {
    if (r.kind === 'coins') {
      const before = p.coins;
      p.coins = addCapped(p.coins, r.amount, ctx.config);
      p.coinsEarnedTotal = addCapped(p.coinsEarnedTotal, p.coins - before, ctx.config);
      granted.push(r);
    } else if (r.kind === 'cosmetic') {
      if (p.inventory.cosmetics.includes(r.itemId)) alreadyOwned.push(r);
      else {
        p.inventory.cosmetics = insertSorted(p.inventory.cosmetics, r.itemId);
        granted.push(r);
      }
    } else if (p.inventory.styles.includes(r.styleId)) alreadyOwned.push(r);
    else {
      p.inventory.styles = insertSorted(p.inventory.styles, r.styleId);
      granted.push(r);
    }
  }
  return { granted, alreadyOwned };
}

export function claimMilestone(profile: Profile, input: unknown, ctx: Ctx): OpResult<MilestoneReceipt> {
  if (!isObj(input) || typeof input.milestoneId !== 'string' || !ID_RE.test(input.milestoneId)) return invalid('milestoneId');
  const milestoneId = input.milestoneId;
  const m = ctx.config.trophyRoad.find((x) => x.id === milestoneId);
  if (!m) return fail('UNKNOWN_MILESTONE', `no milestone ${milestoneId}`);
  if (profile.roadClaimed.includes(milestoneId)) {
    return { ok: true, duplicate: true, profile: structuredClone(profile), receipt: { milestoneId, granted: [], alreadyOwned: [], coins: profile.coins } };
  }
  if (profile.trophiesBest < m.trophies) return fail('MILESTONE_NOT_REACHED', `needs ${m.trophies} trophies`, { trophies: m.trophies });
  const p = begin(profile, ctx);
  const { granted, alreadyOwned } = grant(p, m.rewards, ctx);
  p.roadClaimed = insertSorted(p.roadClaimed, milestoneId);
  return { ok: true, duplicate: false, profile: p, receipt: { milestoneId, granted, alreadyOwned, coins: p.coins } };
}

/** Claims every reached milestone in road order (for an "auto-claim" UX). */
export function claimAllMilestones(profile: Profile, ctx: Ctx): OpOk<MilestoneReceipt[]> {
  let p = profile;
  const receipts: MilestoneReceipt[] = [];
  for (const m of claimableMilestones(profile.trophiesBest, profile.roadClaimed, ctx.config)) {
    const r = claimMilestone(p, { milestoneId: m.id }, ctx);
    if (r.ok) {
      p = r.profile;
      receipts.push(r.receipt);
    }
  }
  return { ok: true, duplicate: receipts.length === 0, profile: p === profile ? structuredClone(profile) : p, receipt: receipts };
}

// ---------------------------------------------------------------- inventory: equip

export type EquipSlot = 'style' | CosmeticKind;

export function equip(profile: Profile, input: unknown, ctx: Ctx): OpResult<{ slot: EquipSlot; itemId: string | null }> {
  if (!isObj(input)) return invalid('equip', 'must be an object');
  const { slot, itemId } = input;
  if (slot !== 'style' && !(COSMETIC_KINDS as readonly unknown[]).includes(slot)) return invalid('slot');
  if (itemId !== null && (typeof itemId !== 'string' || !ID_RE.test(itemId))) return invalid('itemId');
  const s = slot as EquipSlot;
  const p = begin(profile, ctx);
  if (s === 'style') {
    if (itemId === null) return invalid('itemId', 'a style is always equipped');
    if (!p.inventory.styles.includes(itemId)) return fail('NOT_OWNED', `style ${itemId} is not owned`);
    const duplicate = p.equipped.style === itemId;
    p.equipped.style = itemId;
    return { ok: true, duplicate, profile: p, receipt: { slot: s, itemId } };
  }
  if (itemId === null) {
    const duplicate = p.equipped.cosmetics[s] === undefined;
    delete p.equipped.cosmetics[s];
    return { ok: true, duplicate, profile: p, receipt: { slot: s, itemId } };
  }
  if (!p.inventory.cosmetics.includes(itemId)) return fail('NOT_OWNED', `${itemId} is not owned`);
  const def = ctx.config.cosmetics.find((c) => c.id === itemId);
  if (!def) return fail('UNKNOWN_ITEM', `no item ${itemId}`);
  if (def.kind !== s) return invalid('slot', `${itemId} goes in ${def.kind}`);
  const duplicate = p.equipped.cosmetics[s] === itemId;
  p.equipped.cosmetics[s] = itemId;
  return { ok: true, duplicate, profile: p, receipt: { slot: s, itemId } };
}

// ---------------------------------------------------------------- flags (onboarding, settings)

export function setFlag(profile: Profile, input: unknown, ctx: Ctx): OpResult<{ key: string; value: number }> {
  if (!isObj(input) || typeof input.key !== 'string' || !FLAG_KEY_RE.test(input.key)) return invalid('key');
  const { key, value } = input;
  if (!isNat(value) || value > 0x7fffffff) return invalid('value', 'must be an integer 0..2^31-1');
  if (!(key in profile.flags) && Object.keys(profile.flags).length >= ctx.config.limits.maxFlags) return fail('TOO_MANY_FLAGS', 'flag limit reached');
  const p = begin(profile, ctx);
  const duplicate = p.flags[key] === value;
  p.flags[key] = value;
  return { ok: true, duplicate, profile: p, receipt: { key, value } };
}

// ---------------------------------------------------------------- identity: auth + backup

/** Checks a device secret against the stored hash (constant-time on the digest). */
export function authenticate(profile: Profile, deviceSecret: unknown): boolean {
  if (typeof deviceSecret !== 'string' || deviceSecret.length < 16 || deviceSecret.length > 128) return false;
  return timingSafeEqualHex(hashDeviceSecret(deviceSecret), profile.auth.deviceSecretHash);
}

/**
 * Issues a new backup code, replacing (and invalidating) any earlier one. `keyBytes` = 10 bytes from
 * crypto.getRandomValues. The code is shown once to the player; only its key's hash is stored.
 */
export function exportBackup(profile: Profile, keyBytes: Uint8Array, ctx: Ctx): OpOk<{ code: string }> {
  const p = begin(profile, ctx);
  const code = formatBackupCode(p.playerId, keyBytes);
  const parsed = parseBackupCode(code)!;
  p.auth.backupKeyHash = hashBackupKey(parsed.key);
  p.auth.backupFailures = 0;
  return { ok: true, duplicate: false, profile: p, receipt: { code } };
}

export interface ImportBackupRequest {
  code: string;
  /** hashDeviceSecret(newSecret) for the new device; the old device's secret stops working. */
  newDeviceSecretHash: string;
}

/**
 * Moves the account to a new device. Use `parseBackupCode(code).playerId` to route the request to the
 * right PlayerDO first. The code is one-time: after a successful import it is spent, and the player can
 * export a fresh one. Failed guesses count toward a lockout; on failure persist `profile` if present.
 */
export function importBackup(profile: Profile, input: unknown, ctx: Ctx): OpResult<{ playerId: string }> {
  if (!isObj(input)) return invalid('import', 'must be an object');
  if (typeof input.newDeviceSecretHash !== 'string' || !HASH_RE.test(input.newDeviceSecretHash)) return invalid('newDeviceSecretHash');
  const parsed = typeof input.code === 'string' ? parseBackupCode(input.code) : null;
  if (!parsed) return fail('BAD_BACKUP_CODE', 'backup code is malformed (check for typos)');
  if (parsed.playerId !== profile.playerId) return fail('WRONG_PLAYER', 'backup code is for another player');
  const { auth } = profile;
  if (auth.backupLockedUntil > ctx.now) return fail('BACKUP_LOCKED', 'too many attempts', { retryAt: auth.backupLockedUntil });
  if (auth.backupKeyHash === null) return fail('BACKUP_NOT_ENABLED', 'no active backup code');

  const p = begin(profile, ctx);
  if (!timingSafeEqualHex(hashBackupKey(parsed.key), auth.backupKeyHash)) {
    p.auth.backupFailures++;
    if (p.auth.backupFailures >= ctx.config.limits.backupMaxFailures) {
      p.auth.backupFailures = 0;
      p.auth.backupLockedUntil = ctx.now + ctx.config.limits.backupLockoutMs;
    }
    return { ...fail('BACKUP_MISMATCH', 'backup code is not valid'), profile: p };
  }
  p.auth = { deviceSecretHash: input.newDeviceSecretHash, backupKeyHash: null, backupFailures: 0, backupLockedUntil: 0 };
  return { ok: true, duplicate: false, profile: p, receipt: { playerId: p.playerId } };
}

// ---------------------------------------------------------------- client view

/** What the client may see: everything except credentials and the idempotency ledger. */
export type ClientProfileView = Omit<Profile, 'auth' | 'ledger'> & { backupActive: boolean };

export function toClientView(profile: Profile): ClientProfileView {
  const { auth, ledger: _ledger, ...rest } = structuredClone(profile);
  return { ...rest, backupActive: auth.backupKeyHash !== null };
}
