import { DurableObject } from 'cloudflare:workers';
import {
  applyVerifiedResult, authenticate, claimAllMilestones, claimMilestone, createProfile, deserializeProfile, equip, exportBackup,
  importBackup, purchase, serializeProfile, setFlag, toClientView, validateConfig,
  type ClientProfileView, type Ctx, type MetaError, type OpResult, type Profile, type ResultReceipt, type VerifiedResult,
} from '@thumb-war/meta';
import { ECONOMY } from './economy-config.ts';
import type { Env } from './env.ts';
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

/** `done: false` = try again later. A refusal that can never change is `done` with an error. */
export type PayoutReply = { done: true; receipt: ResultReceipt } | { done: boolean; error: string };

/**
 * PlayerDO: one per player, holding one profile (bible §13.4). The rules live in packages/meta; this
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
    if (this.ctx.storage.kv.get('profile') !== undefined) return null;
    const profile = createProfile({ playerId, deviceSecretHash, now: Date.now() }, ECONOMY);
    this.save(profile);
    return { ok: true, profile: toClientView(profile) };
  }

  read(deviceSecret: string): PlayerReply {
    const p = this.login(deviceSecret);
    return 'error' in p ? p : { ok: true, profile: toClientView(p.profile) };
  }

  run(deviceSecret: string, op: ClientOp, body: unknown): PlayerReply {
    const p = this.login(deviceSecret);
    return 'error' in p ? p : this.finish(CLIENT_OPS[op](p.profile, body, this.now()));
  }

  /** Moving to a new device: the backup code is the credential here, not the device secret. */
  importBackup(body: unknown): PlayerReply {
    const p = this.load();
    if (p === null) return refuse('BACKUP_MISMATCH'); // same answer as a wrong key
    return 'error' in p ? p : this.finish(importBackup(p.profile, body, this.now()));
  }

  /**
   * Pays one verified match. Only RoomDO calls this, from its own record of a match both players
   * agreed on; no Worker route leads here. Repeats are recognised by match id and pay nothing.
   */
  applyResult(result: VerifiedResult): PayoutReply {
    const p = this.load();
    if (p === null) return { done: true, error: 'NO_PROFILE' };
    if ('error' in p) return { done: false, error: p.error };
    const r = applyVerifiedResult(p.profile, result, this.now());
    if (!r.ok) return { done: r.error.code !== 'LEDGER_FULL', error: r.error.code };
    if (!r.duplicate) this.save(r.profile);
    return { done: true, receipt: r.receipt };
  }

  // ------------------------------------------------------------------ internals

  private now(): Ctx {
    return { now: Date.now(), config: ECONOMY };
  }

  private load(): { profile: Profile } | { ok: false; error: MetaError['code'] } | null {
    const text = this.ctx.storage.kv.get<string>('profile');
    if (text === undefined) return null;
    const r = deserializeProfile(text);
    if (r.ok) return { profile: r.profile };
    // Never overwritten: the stored bytes stay for repair.
    logError('player', r.error.code);
    return { ok: false, error: r.error.code };
  }

  private login(deviceSecret: string): { profile: Profile } | { ok: false; error: MetaError['code'] } {
    const p = this.load();
    if (p === null) return refuse('AUTH_FAILED'); // same answer as a wrong secret
    if ('error' in p) return p;
    return authenticate(p.profile, deviceSecret) ? p : refuse('AUTH_FAILED');
  }

  private finish(r: OpResult<unknown>): PlayerReply {
    // A failure can carry a profile too (backup lockout counters). Repeats change nothing, so no write.
    if (r.profile && !(r.ok && r.duplicate)) this.save(r.profile);
    if (!r.ok) return { ok: false, error: r.error.code, ...(r.error.detail ? { detail: r.error.detail } : {}) };
    return { ok: true, profile: toClientView(r.profile), receipt: r.receipt, duplicate: r.duplicate };
  }

  private save(p: Profile): void {
    this.ctx.storage.kv.put('profile', serializeProfile(p));
  }
}

const refuse = (error: MetaError['code']) => ({ ok: false, error }) as const;
