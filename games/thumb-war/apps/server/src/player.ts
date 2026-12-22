import { DurableObject } from 'cloudflare:workers';
import {
  applyVerifiedResult, authenticate, claimAllMilestones, claimMilestone, createProfile, deserializeProfile, equip, exportBackup,
  importBackup, purchase, serializeProfile, setFlag, toClientView, validateConfig,
  type ClientProfileView, type Ctx, type MetaError, type OpResult, type Profile, type ResultReceipt, type VerifiedResult,
} from '@thumb-war/meta';
import { addMatch, ANTI_FARM, emptyRecord, isKnown, overLimit, type MatchKind, type MatchRecord } from './anti-farm.ts';
import { ECONOMY } from './economy-config.ts';
import type { Env } from './env.ts';
import { PAYOUT_GIVE_UP_MS } from './limits.ts';
import { logError } from './log.ts';

// A broken economy table must never pay anyone: refuse to start at all.
const issues = validateConfig(ECONOMY);
if (issues.length > 0) throw new Error(`invalid economy config: ${issues.map((i) => `${i.path} ${i.message}`).join('; ')}`);

/** Operations a client may ask for on its own profile. Results are deliberately not one of them. */
const CLIENT_OPS = {
  purchase,
  equip,
  flag: setFlag,
  claim: (p: Profile, body: unknown, ctx: Ctx): OpResult<unknown> =>
    (body as { all?: unknown } | null)?.all === true ? claimAllMilestones(p, ctx) : claimMilestone(p, body, ctx),
  backup: (p: Profile, _body: unknown, ctx: Ctx) => exportBackup(p, crypto.getRandomValues(new Uint8Array(10)), ctx),
} satisfies Record<string, (p: Profile, body: unknown, ctx: Ctx) => OpResult<unknown>>;

export type ClientOp = keyof typeof CLIENT_OPS;
export const isClientOp = (s: string): s is ClientOp => Object.hasOwn(CLIENT_OPS, s);

export type PlayerReply =
  | { ok: true; profile: ClientProfileView; receipt?: unknown; duplicate?: boolean }
  | { ok: false; error: MetaError['code']; detail?: MetaError['detail'] };

/** What a room tells one player's object about a finished match. */
export interface MatchReport extends Omit<VerifiedResult, 'playerId' | 'noTrophyLoss'> {
  kind: MatchKind;
  /** null = anonymous. Never shown to the player. */
  opponentId: string | null;
  /** Were payouts switched on when the match ended? */
  pay: boolean;
}

/** `done: false` = try again later. A refusal that can never change is `done` with an error. */
export type MatchReply = { done: true; receipt: ResultReceipt } | { done: boolean; error: string };

/** Off unless explicitly switched on (docs/SECURITY.md R1, P1–P4 come first). */
export const payoutsOn = (env: Env): boolean => env.PAYOUTS === 'on';

/** Longer than a room keeps retrying, so a repeat is always recognised. */
const KEEP_RECENT_MS = Math.max(ANTI_FARM.windowMs, PAYOUT_GIVE_UP_MS + 2 * 60 * 60 * 1000);

/** One stored value per player, so every operation writes exactly one row. */
interface Stored {
  /** serializeProfile output. */
  profile: string;
  record: MatchRecord;
}

interface Loaded {
  profile: Profile;
  record: MatchRecord;
}

/**
 * PlayerDO: one per player, holding one profile (bible §13.4) and a record of recent matches. The rules live in packages/meta; this
 * class only authenticates, stores and answers with toClientView, never the raw profile.
 *
 * Every method is synchronous from read to write (`storage.kv` is the synchronous SQLite-backed API),
 * so operations on one player can't interleave. Don't add an `await` in between. Replies leave the
 * object only after the write is durable (Durable Object output gate).
 *
 * An object that was never created stores nothing, so probing random ids leaves no trace.
 */
export class PlayerDO extends DurableObject<Env> {
  create(playerId: string, deviceSecretHash: string): PlayerReply | null {
    if (this.ctx.storage.kv.get('player') !== undefined) return null;
    const profile = createProfile({ playerId, deviceSecretHash, now: Date.now() }, ECONOMY);
    this.save(profile, emptyRecord());
    return { ok: true, profile: toClientView(profile) };
  }

  read(deviceSecret: string): PlayerReply {
    const p = this.login(deviceSecret);
    return 'error' in p ? p : { ok: true, profile: toClientView(p.profile) };
  }

  run(deviceSecret: string, op: ClientOp, body: unknown): PlayerReply {
    const p = this.login(deviceSecret);
    return 'error' in p ? p : this.finish(p.record, CLIENT_OPS[op](p.profile, body, this.now()));
  }

  /** Moving to a new device: the backup code is the credential here, not the device secret. */
  importBackup(body: unknown): PlayerReply {
    const p = this.load();
    if (p === null) return refuse('BACKUP_MISMATCH'); // same answer as a wrong key
    return 'error' in p ? p : this.finish(p.record, importBackup(p.profile, body, this.now()));
  }

  /**
   * Deletes the account for good: profile, secrets, backup code and match record. Nothing brings it
   * back: every other method treats a missing profile as "no such player", and only `create`, which
   * always gets a fresh random id, writes one. A payout still on its way is dropped (NO_PROFILE).
   */
  async erase(deviceSecret: string): Promise<{ ok: true } | { ok: false; error: MetaError['code'] }> {
    const p = this.login(deviceSecret);
    if ('error' in p) return p;
    this.ctx.storage.kv.delete('player'); // at once, before anything else can run
    await this.ctx.storage.deleteAll(); // then the empty database too, so nothing is stored or billed
    return { ok: true };
  }

  /**
   * Records one finished match and, if it may, pays for it. Only RoomDO calls this; no Worker route
   * leads here. Repeats are recognised by match id: they count nothing and pay nothing.
   */
  recordMatch(m: MatchReport): MatchReply {
    const p = this.load();
    if (p === null) return { done: true, error: 'NO_PROFILE' };
    if ('error' in p) return { done: false, error: p.error };
    const { record } = p;
    const known = isKnown(record, m.matchId);
    const counted = (paid: boolean, limited = false) =>
      known ? record : addMatch(record, m.kind, limited, { match: m.matchId, at: m.endedAt, opponent: m.opponentId, paid }, KEEP_RECENT_MS);
    const unpaid = (error: string, limited = false): MatchReply => {
      if (!known) this.save(p.profile, counted(false, limited));
      return { done: true, error };
    };

    if (m.kind !== 'verified' || m.opponentId === null) return unpaid('NOT_RANKED');
    // Both must say yes: `m.pay` is the switch when the match ended, so turning payouts on later never
    // pays old matches, and turning them off stops debts still being retried.
    if (!m.pay || !payoutsOn(this.env)) return unpaid('PAYOUTS_OFF');
    if (!known && overLimit(record, m.opponentId, m.endedAt, ANTI_FARM)) return unpaid('REPEAT_OPPONENT', true);
    const { matchId, mode, format, outcome, endedAt } = m;
    const r = applyVerifiedResult(p.profile, { matchId, playerId: p.profile.playerId, mode, format, outcome, endedAt }, this.now());
    if (!r.ok) return r.error.code === 'LEDGER_FULL' ? { done: false, error: r.error.code } : unpaid(r.error.code);
    // A match recorded as unpaid stays unpaid, whatever changed since.
    if (known && !r.duplicate) return { done: true, error: 'NOT_PAID' };
    if (!r.duplicate) this.save(r.profile, counted(true));
    return { done: true, receipt: r.receipt };
  }

  // ------------------------------------------------------------------ internals

  private now(): Ctx {
    return { now: Date.now(), config: ECONOMY };
  }

  private load(): Loaded | { ok: false; error: MetaError['code'] } | null {
    const stored = this.ctx.storage.kv.get<Stored>('player');
    if (stored === undefined) return null;
    const r = deserializeProfile(stored.profile);
    if (r.ok) return { profile: r.profile, record: stored.record };
    // Never overwritten: the stored bytes stay for repair.
    logError('player', r.error.code);
    return { ok: false, error: r.error.code };
  }

  private login(deviceSecret: string): Loaded | { ok: false; error: MetaError['code'] } {
    const p = this.load();
    if (p === null) return refuse('AUTH_FAILED'); // same answer as a wrong secret
    if ('error' in p) return p;
    return authenticate(p.profile, deviceSecret) ? p : refuse('AUTH_FAILED');
  }

  private finish(record: MatchRecord, r: OpResult<unknown>): PlayerReply {
    // A failure can carry a profile too (backup lockout counters). Repeats change nothing, so no write.
    if (r.profile && !(r.ok && r.duplicate)) this.save(r.profile, record);
    if (!r.ok) return { ok: false, error: r.error.code, ...(r.error.detail ? { detail: r.error.detail } : {}) };
    return { ok: true, profile: toClientView(r.profile), receipt: r.receipt, duplicate: r.duplicate };
  }

  private save(p: Profile, record: MatchRecord): void {
    this.ctx.storage.kv.put('player', { profile: serializeProfile(p), record } satisfies Stored);
  }
}

const refuse = (error: MetaError['code']) => ({ ok: false, error }) as const;
