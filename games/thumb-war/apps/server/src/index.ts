/**
 * Thumb War Worker (bible §13.4). Local-only until decision D5 (Cloudflare account).
 *
 *   GET  /health                      liveness
 *   GET  /ice                         ICE servers (STUN only; TURN credentials need the account, D5)
 *   GET  /mm[?v=sim]         (WS)     Quick Match queue → MatchmakerDO
 *   POST /friend  {fmt}               create a friend room → { room, token, fmt, link }
 *   POST /friend/:room/join           claim the guest slot once → { room, token, fmt }
 *   GET  /room/:room?token=…[&v=sim] (WS)  signaling → RoomDO
 *   …    /player…                    accounts, shop, backup → player-routes.ts
 *   POST /verify   Bearer <token>     upload the match replay (binary) → re-simulated result
 *
 * /mm (`&ticket=`), /friend and /friend/:room/join (`Authorization: Bearer <ticket>`) take a player
 * ticket. Without one a match can be played but pays nobody.
 *
 * Everything a client sends is validated here or in the Durable Object; nothing internal is
 * routable from outside (the DOs only see requests this Worker builds). Threat model: docs/SECURITY.md.
 */
import { MAX_REPLAY_BYTES } from '@thumb-war/net/core';
import { addressKey, clientTag } from './client-key.ts';
import type { Env } from './env.ts';
import { ROOM_TTL_MS } from './limits.ts';
import { json, readCapped, readSmallJson } from './http.ts';
import { errorName, logError } from './log.ts';
import { playerRoute } from './player-routes.ts';
import { RateLimiter, type RouteLimit } from './ratelimit.ts';
import { SIMS } from './sim-registry.ts';
import { type Ticket, verifyTicket } from './ticket.ts';
import { mintToken, newRoomId, ROOM_ID_RE, verifyToken } from './token.ts';
import { VERSION_RE } from './validate.ts';

export { RoomDO } from './room.ts';
export { MatchmakerDO } from './matchmaker.ts';
export { PlayerDO } from './player.ts';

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

  const player = await playerRoute(req, env, path, (route) => allow(env, route, ip));
  if (player) return player;

  if (req.method === 'GET' && path === '/mm') {
    if (!isWs) return json({ error: 'expected websocket' }, 426);
    if (!(await allow(env, 'mm', ip))) return json({ error: 'rate limited' }, 429);
    if (!env.ROOM_SECRET) return json({ error: 'internal' }, 500);
    const v = url.searchParams.get('v') ?? '';
    if (v && !VERSION_RE.test(v)) return json({ error: 'bad version' }, 400);
    if (v && SIMS.length > 0 && !SIMS.some((s) => s.simVersion === v)) return refuseSocket('version_unsupported');
    const ticket = await readTicket(env, url.searchParams.get('ticket'));
    if (ticket === 'invalid') return refuseSocket('ticket_invalid');
    const stub = env.MATCHMAKER.get(env.MATCHMAKER.idFromName('global'));
    const headers = new Headers({ Upgrade: 'websocket', 'x-client': await clientTag(env.ROOM_SECRET, ip), 'x-version': v });
    if (ticket) {
      headers.set('x-player', ticket.p);
      headers.set('x-trophies', String(ticket.t));
    }
    return stub.fetch('https://mm/ws', { headers });
  }

  if (req.method === 'POST' && path === '/friend') {
    if (!(await allow(env, 'friend', ip))) return json({ error: 'rate limited' }, 429);
    const ticket = await readTicket(env, bearer(req));
    if (ticket === 'invalid') return json({ error: 'ticket_invalid' }, 403);
    const body = await readSmallJson(req, 64);
    const fmt = body?.fmt;
    if (fmt !== 1 && fmt !== 3) return json({ error: 'fmt must be 1 or 3' }, 400);
    const room = newRoomId();
    const res = await roomStub(env, room).fetch('https://room/init', { method: 'POST', body: JSON.stringify({ fmt }) });
    if (!res.ok) return json({ error: 'could not create room' }, 503);
    const token = await mintToken(env.ROOM_SECRET, { r: room, s: 0, f: fmt, k: 'f', p: ticket?.p }, undefined, HOST_TOKEN_TTL_S);
    return json({ room, token, fmt, link: `/f/${room}?fmt=${fmt}` });
  }

  const join = /^\/friend\/([^/]+)\/join$/.exec(path);
  if (req.method === 'POST' && join) {
    if (!(await allow(env, 'friend', ip))) return json({ error: 'rate limited' }, 429);
    const room = join[1]!;
    if (!ROOM_ID_RE.test(room)) return json({ error: 'bad room' }, 400);
    const ticket = await readTicket(env, bearer(req));
    if (ticket === 'invalid') return json({ error: 'ticket_invalid' }, 403);
    const res = await roomStub(env, room).fetch('https://room/claim', { method: 'POST' });
    if (res.status === 404) return json({ error: 'no such room' }, 404);
    if (res.status === 409) return json({ error: 'room full' }, 409);
    if (!res.ok) return json({ error: 'unavailable' }, 503);
    const { fmt } = (await res.json()) as { fmt: 1 | 3 };
    const token = await mintToken(env.ROOM_SECRET, { r: room, s: 1, f: fmt, k: 'f', p: ticket?.p });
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
    if (claims.p) headers.set('x-player', claims.p);
    if (v !== null) headers.set('x-version', v);
    return roomStub(env, claims.r).fetch('https://room/ws', { headers });
  }

  if (req.method === 'POST' && path === '/verify') {
    if (!(await allow(env, 'verify', ip))) return json({ error: 'rate limited' }, 429);
    const claims = await verifyToken(env.ROOM_SECRET, bearer(req));
    if (!claims) return json({ error: 'bad token' }, 403);
    const declared = Number(req.headers.get('Content-Length') ?? NaN);
    if (!(declared > 0) || declared > MAX_REPLAY_BYTES) return json({ error: 'replay size' }, 413);
    const body = await readCapped(req, MAX_REPLAY_BYTES);
    if (!body) return json({ error: 'replay size' }, 413);
    return roomStub(env, claims.r).fetch('https://room/verify', {
      method: 'POST',
      headers: { 'x-slot': String(claims.s), 'x-room': claims.r },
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

async function allow(env: Env, route: RouteLimit, ip: string): Promise<boolean> {
  if (!limiter.take(route, ip)) return false;
  return !env.EDGE_LIMIT || (await env.EDGE_LIMIT.limit({ key: `${route}|${addressKey(ip)}` })).success;
}

function bearer(req: Request): string | null {
  const auth = req.headers.get('Authorization');
  return auth?.startsWith('Bearer ') ? auth.slice(7) : null;
}

/** A bad or expired ticket is refused, not ignored: silently playing for nothing would be worse. */
async function readTicket(env: Env, ticket: string | null): Promise<Ticket | null | 'invalid'> {
  return ticket === null ? null : ((await verifyTicket(env.ROOM_SECRET, ticket)) ?? 'invalid');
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
