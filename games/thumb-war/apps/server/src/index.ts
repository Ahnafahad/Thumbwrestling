/**
 * Thumb War Worker (bible §13.4). Local-only until decision D5 (Cloudflare account).
 *
 *   GET  /health                      liveness
 *   GET  /ice                         ICE servers (STUN only; TURN credentials need the account, D5)
 *   GET  /mm[?v=sim]         (WS)     Quick Match queue → MatchmakerDO
 *   POST /friend  {fmt}               create a friend room → { room, token, fmt, link }
 *   POST /friend/:room/join           claim the guest slot once → { room, token, fmt }
 *   GET  /room/:room?token=…[&v=sim] (WS)  signaling → RoomDO
 *   POST /verify   Bearer <token>     upload the match replay (binary) → re-simulated result
 *
 * Everything a client sends is validated here or in the Durable Object; nothing internal is
 * routable from outside (the DOs only see requests this Worker builds). Threat model: docs/SECURITY.md.
 */
import { MAX_REPLAY_BYTES } from '@thumb-war/net/core';
import { addressKey, clientTag } from './client-key.ts';
import type { Env } from './env.ts';
import { ROOM_TTL_MS } from './limits.ts';
import { errorName, logError } from './log.ts';
import { type LIMITS_BY_ROUTE, RateLimiter } from './ratelimit.ts';
import { SIMS } from './sim-registry.ts';
import { mintToken, newRoomId, ROOM_ID_RE, verifyToken } from './token.ts';
import { VERSION_RE } from './validate.ts';

export { RoomDO } from './room.ts';
export { MatchmakerDO } from './matchmaker.ts';

const limiter = new RateLimiter();
/** A friend room can live one TTL waiting for the guest plus one after; its host's token must last as long. */
const HOST_TOKEN_TTL_S = (2 * ROOM_TTL_MS) / 1000;
const STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }];

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    try {
      return await route(req, env);
    } catch (err) {
      logError('unhandled', errorName(err));
      return json({ error: 'internal' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;

async function route(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname;
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  const isWs = req.headers.get('Upgrade')?.toLowerCase() === 'websocket';

  if (!originAllowed(req, url, env)) return json({ error: 'origin' }, 403);

  if (req.method === 'GET' && path === '/health') return json({ ok: true });
  if (req.method === 'GET' && path === '/ice') return json({ iceServers: STUN });

  if (req.method === 'GET' && path === '/mm') {
    if (!isWs) return json({ error: 'expected websocket' }, 426);
    if (!(await allow(env, 'mm', ip))) return json({ error: 'rate limited' }, 429);
    if (!env.ROOM_SECRET) return json({ error: 'internal' }, 500);
    const v = url.searchParams.get('v') ?? '';
    if (v && !VERSION_RE.test(v)) return json({ error: 'bad version' }, 400);
    if (v && SIMS.length > 0 && !SIMS.some((s) => s.simVersion === v)) return refuseSocket('version_unsupported');
    const stub = env.MATCHMAKER.get(env.MATCHMAKER.idFromName('global'));
    return stub.fetch('https://mm/ws', {
      headers: { Upgrade: 'websocket', 'x-client': await clientTag(env.ROOM_SECRET, ip), 'x-version': v },
    });
  }

  if (req.method === 'POST' && path === '/friend') {
    if (!(await allow(env, 'friend', ip))) return json({ error: 'rate limited' }, 429);
    const body = await readSmallJson(req, 64);
    const fmt = body?.fmt;
    if (fmt !== 1 && fmt !== 3) return json({ error: 'fmt must be 1 or 3' }, 400);
    const room = newRoomId();
    const res = await roomStub(env, room).fetch('https://room/init', { method: 'POST', body: JSON.stringify({ fmt }) });
    if (!res.ok) return json({ error: 'could not create room' }, 503);
    const token = await mintToken(env.ROOM_SECRET, { r: room, s: 0, f: fmt, k: 'f' }, undefined, HOST_TOKEN_TTL_S);
    return json({ room, token, fmt, link: `/f/${room}?fmt=${fmt}` });
  }

  const join = /^\/friend\/([^/]+)\/join$/.exec(path);
  if (req.method === 'POST' && join) {
    if (!(await allow(env, 'friend', ip))) return json({ error: 'rate limited' }, 429);
    const room = join[1]!;
    if (!ROOM_ID_RE.test(room)) return json({ error: 'bad room' }, 400);
    const res = await roomStub(env, room).fetch('https://room/claim', { method: 'POST' });
    if (res.status === 404) return json({ error: 'no such room' }, 404);
    if (res.status === 409) return json({ error: 'room full' }, 409);
    if (!res.ok) return json({ error: 'unavailable' }, 503);
    const { fmt } = (await res.json()) as { fmt: 1 | 3 };
    const token = await mintToken(env.ROOM_SECRET, { r: room, s: 1, f: fmt, k: 'f' });
    return json({ room, token, fmt });
  }

  const roomWs = /^\/room\/([^/]+)$/.exec(path);
  if (req.method === 'GET' && roomWs) {
    if (!isWs) return json({ error: 'expected websocket' }, 426);
    if (!(await allow(env, 'room', ip))) return json({ error: 'rate limited' }, 429);
    const claims = await verifyToken(env.ROOM_SECRET, url.searchParams.get('token'));
    if (!claims || claims.r !== roomWs[1]) return json({ error: 'bad token' }, 403);
    const v = url.searchParams.get('v');
    if (v !== null && !VERSION_RE.test(v)) return json({ error: 'bad version' }, 400);
    const headers = new Headers({ Upgrade: 'websocket', 'x-slot': String(claims.s), 'x-fmt': String(claims.f) });
    if (claims.k === 'f') headers.set('x-friend', '1');
    if (v !== null) headers.set('x-version', v);
    return roomStub(env, claims.r).fetch('https://room/ws', { headers });
  }

  if (req.method === 'POST' && path === '/verify') {
    if (!(await allow(env, 'verify', ip))) return json({ error: 'rate limited' }, 429);
    const auth = req.headers.get('Authorization');
    const claims = await verifyToken(env.ROOM_SECRET, auth?.startsWith('Bearer ') ? auth.slice(7) : null);
    if (!claims) return json({ error: 'bad token' }, 403);
    const declared = Number(req.headers.get('Content-Length') ?? NaN);
    if (!(declared > 0) || declared > MAX_REPLAY_BYTES) return json({ error: 'replay size' }, 413);
    const body = await readCapped(req, MAX_REPLAY_BYTES);
    if (!body) return json({ error: 'replay size' }, 413);
    return roomStub(env, claims.r).fetch('https://room/verify', {
      method: 'POST',
      headers: { 'x-slot': String(claims.s) },
      body,
    });
  }

  return json({ error: 'not found' }, 404);
}

/**
 * Browsers always send Origin on WebSockets and cross-site POSTs, so this keeps other websites from
 * spending our quota through their visitors. It is not authentication: scripts can send any Origin.
 */
function originAllowed(req: Request, url: URL, env: Env): boolean {
  const origin = req.headers.get('Origin');
  if (origin === null || origin === url.origin) return true;
  return (env.ALLOWED_ORIGINS ?? '').split(',').some((o) => o.trim() === origin);
}

async function allow(env: Env, route: keyof typeof LIMITS_BY_ROUTE, ip: string): Promise<boolean> {
  if (!limiter.take(route, ip)) return false;
  return !env.EDGE_LIMIT || (await env.EDGE_LIMIT.limit({ key: `${route}|${addressKey(ip)}` })).success;
}

/** Browsers can't read the status of a failed upgrade, so open the socket just to say why. */
function refuseSocket(code: string): Response {
  const pair = new WebSocketPair();
  pair[1].accept();
  pair[1].send(JSON.stringify({ t: 'error', code }));
  pair[1].close(4002, code);
  return new Response(null, { status: 101, webSocket: pair[0] });
}

function roomStub(env: Env, room: string): DurableObjectStub {
  return env.ROOM.get(env.ROOM.idFromName(room));
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** Reads at most `max` bytes; null if the body is larger (Content-Length can lie). */
async function readCapped(req: Request, max: number): Promise<Uint8Array | null> {
  if (!req.body) return null;
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.byteLength;
  }
  return out;
}

async function readSmallJson(req: Request, max: number): Promise<Record<string, unknown> | null> {
  const bytes = await readCapped(req, max);
  if (!bytes) return null;
  try {
    const v: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
