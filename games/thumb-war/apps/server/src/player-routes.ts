/**
 *   POST /player                      create an anonymous account → { playerId, deviceSecret, profile, ticket } (secret shown once)
 *   GET  /player                      profile + fresh ticket
 *   DELETE /player                    erase the account for good → { deleted: true }
 *   POST /player/purchase|claim|equip|flag   body as in packages/meta README
 *   POST /player/backup               new one-time backup code → receipt.code
 *   POST /player/import               { code, newDeviceSecretHash } move the account to a new device
 *
 * All but create and import need `Authorization: Bearer <playerId>.<deviceSecret>`.
 */
import { newDeviceIdentity, parseBackupCode, PLAYER_ID_RE, type MetaErrorCode } from '@thumb-war/meta';
import type { Env } from './env.ts';
import { json, readSmallJson } from './http.ts';
import { isClientOp, type PlayerDO, type PlayerReply } from './player.ts';
import type { RouteLimit } from './ratelimit.ts';
import { mintTicket } from './ticket.ts';

const MAX_BODY = 512;

const STATUS: Partial<Record<MetaErrorCode, number>> = {
  INVALID_INPUT: 400, BAD_BACKUP_CODE: 400,
  AUTH_FAILED: 401,
  WRONG_PLAYER: 403, BACKUP_MISMATCH: 403, BACKUP_NOT_ENABLED: 403,
  UNKNOWN_ITEM: 404, UNKNOWN_MILESTONE: 404,
  BACKUP_LOCKED: 429, LEDGER_FULL: 429,
  CORRUPT_PROFILE: 500, UNSUPPORTED_VERSION: 500,
}; // everything else is a conflict with the profile's current state: 409

/** Null if the path isn't a player route. */
export async function playerRoute(req: Request, env: Env, path: string, allow: (route: RouteLimit) => Promise<boolean>): Promise<Response | null> {
  if (path !== '/player' && !path.startsWith('/player/')) return null;
  const action = path.slice('/player/'.length);

  if (req.method === 'POST' && path === '/player') {
    if (!(await allow('create'))) return json({ error: 'rate limited' }, 429);
    const id = newDeviceIdentity(crypto.getRandomValues(new Uint8Array(10)), crypto.getRandomValues(new Uint8Array(32)));
    const r = await stub(env, id.playerId).create(id.playerId, id.deviceSecretHash);
    if (!r) return json({ error: 'could not create player' }, 503);
    return reply(env, r, { playerId: id.playerId, deviceSecret: id.deviceSecret });
  }

  if (req.method === 'POST' && action === 'import') {
    if (!(await allow('import'))) return json({ error: 'rate limited' }, 429);
    const body = await readSmallJson(req, MAX_BODY);
    const parsed = typeof body?.code === 'string' ? parseBackupCode(body.code) : null;
    if (!parsed) return json({ error: 'BAD_BACKUP_CODE' }, 400);
    return reply(env, await stub(env, parsed.playerId).importBackup(body), { playerId: parsed.playerId });
  }

  const read = req.method === 'GET' && path === '/player';
  const erase = req.method === 'DELETE' && path === '/player';
  if (!read && !erase && !(req.method === 'POST' && isClientOp(action))) return json({ error: 'not found' }, 404);
  if (!(await allow('player'))) return json({ error: 'rate limited' }, 429);
  const cred = /^Bearer ([^.]+)\.([A-Za-z0-9_-]{16,128})$/.exec(req.headers.get('Authorization') ?? '');
  if (!cred || !PLAYER_ID_RE.test(cred[1]!)) return json({ error: 'AUTH_FAILED' }, 401);
  const player = stub(env, cred[1]!);
  if (erase) {
    const r = await player.erase(cred[2]!);
    return r.ok ? json({ deleted: true }) : json({ error: r.error }, STATUS[r.error] ?? 409);
  }
  if (read) return reply(env, await player.read(cred[2]!));
  const body = await readSmallJson(req, MAX_BODY);
  if (!body && action !== 'backup') return json({ error: 'INVALID_INPUT' }, 400);
  return reply(env, await player.run(cred[2]!, action as Parameters<PlayerDO['run']>[1], body));
}

function stub(env: Env, playerId: string) {
  return env.PLAYER.get(env.PLAYER.idFromName(playerId));
}

async function reply(env: Env, r: PlayerReply, extra: Record<string, unknown> = {}): Promise<Response> {
  if (!r.ok) return json({ error: r.error, detail: r.detail }, STATUS[r.error] ?? 409);
  const { ok: _ok, ...rest } = r;
  return json({ ...extra, ...rest, ticket: await mintTicket(env.ROOM_SECRET, r.profile.playerId, r.profile.trophies) });
}
