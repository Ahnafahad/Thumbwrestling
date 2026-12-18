import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Miniflare } from 'miniflare';
import { encodeReplay, type MatchReplay } from '@thumb-war/net/core';
import { createMockSim } from '../../../packages/net/test/mock-sim.ts';
import { mintToken } from '../src/token.ts';
import { Client, SECRET, startWorker } from './worker.ts';

let mf: Miniflare;
let ipCounter = 0;
/** Each test gets its own fake client IP so the per-IP rate limiter doesn't couple tests. */
const freshIp = () => `10.0.${(++ipCounter >> 8) & 255}.${ipCounter & 255}`;
/** Inbound request counter for the free-tier budget (HTTP requests + client→server WS messages). */
let requests = 0;

async function http(path: string, init: RequestInit & { ip?: string } = {}) {
  requests++;
  const headers = new Headers(init.headers);
  headers.set('CF-Connecting-IP', init.ip ?? freshIp());
  return mf.dispatchFetch(`http://localhost${path}`, { ...init, headers } as any);
}

async function ws(path: string, ip = freshIp()): Promise<Client> {
  const res = await http(path, { headers: { Upgrade: 'websocket' }, ip });
  if (!res.webSocket) throw new Error(`no websocket: ${res.status} ${await res.text()}`);
  return new Client(res.webSocket as unknown as WebSocket);
}

const sim = createMockSim(600);
/** Plays a full Bo1 with scripted inputs (P1 attacks → P1 wins) and returns the replay bytes. */
function bo1Replay(seed: number, fmt: 1 | 3 = 1, tamper = false): Uint8Array {
  const bouts: MatchReplay['bouts'] = [];
  const boutsToPlay = fmt === 1 ? 1 : 2;
  for (let b = 0; b < boutsToPlay; b++) {
    let s = sim.init({ seed, styleP1: 0, styleP2: 0, bout: b });
    const p1: number[] = [];
    const p2: number[] = [];
    while (!sim.outcome(s)) {
      const f = sim.frame(s);
      const a = f % 3 === 0 ? 0x2e : 0;
      const c = tamper && f === 5 ? 0x22 : 0;
      p1.push(a); p2.push(c);
      s = sim.step(s, a, c);
    }
    bouts.push({ p1: Uint8Array.from(p1), p2: Uint8Array.from(p2) });
  }
  return encodeReplay({ simVersion: sim.simVersion, format: fmt, seed, styleP1: 0, styleP2: 0, bouts });
}

async function postVerify(token: string, body: Uint8Array) {
  return http('/verify', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Length': String(body.length) }, body });
}

beforeAll(async () => {
  mf = await startWorker();
}, 60_000);
afterAll(async () => {
  await mf?.dispose();
});

describe('basics', () => {
  it('health, ICE config (STUN only until D5), 404 for unknown routes', async () => {
    expect(await (await http('/health')).json()).toEqual({ ok: true });
    expect(await (await http('/ice')).json()).toEqual({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] });
    expect((await http('/admin')).status).toBe(404);
    expect((await http('/mm')).status).toBe(426);
  });

  it('fails closed without ROOM_SECRET', async () => {
    const bare = await startWorker({ secret: '' });
    try {
      const r = await bare.dispatchFetch('http://localhost/friend', { method: 'POST', body: '{"fmt":1}' });
      expect(r.status).toBe(500);
    } finally {
      await bare.dispose();
    }
  });
});

describe('Quick Match + signaling + verify: one whole match', () => {
  it('matches two players, relays SDP, verifies identical replays, in ≤ 20 requests', async () => {
    requests = 0;
    const a = await ws('/mm');
    const b = await ws('/mm');
    a.send({ t: 'join', pref: 'any', trophies: 120 });
    expect(await a.next()).toEqual({ t: 'queued', pref: 'any' });
    b.send({ t: 'join', pref: 'bo3', trophies: 180 });
    expect(await b.next()).toEqual({ t: 'queued', pref: 'bo3' });
    const ma = await a.next();
    const mb = await b.next();
    expect(ma).toMatchObject({ t: 'match', slot: 0, fmt: 3 });
    expect(mb).toMatchObject({ t: 'match', slot: 1, fmt: 3, room: ma.room });
    expect((await a.waitClosed())?.reason).toBe('matched');

    const ra = await ws(`/room/${ma.room}?token=${encodeURIComponent(ma.token)}`);
    const ja = await ra.next();
    expect(ja).toMatchObject({ t: 'joined', slot: 0, fmt: 3, peerPresent: false });
    const rb = await ws(`/room/${mb.room}?token=${encodeURIComponent(mb.token)}`);
    const jb = await rb.next();
    expect(jb).toMatchObject({ t: 'joined', slot: 1, fmt: 3, peerPresent: true, seed: ja.seed });
    expect(await ra.next()).toEqual({ t: 'peer', present: true });

    ra.send({ t: 'sdp', kind: 'offer', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n' });
    expect(await rb.next()).toEqual({ t: 'sdp', kind: 'offer', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n' });
    rb.send({ t: 'sdp', kind: 'answer', sdp: 'v=0\r\nanswer\r\n' });
    expect(await ra.next()).toMatchObject({ t: 'sdp', kind: 'answer' });
    ra.send({ t: 'bye' });
    rb.send({ t: 'bye' });
    expect((await ra.waitClosed())?.reason).toBe('bye');

    const replay = bo1Replay(ja.seed, 3);
    const v1 = await postVerify(ma.token, replay);
    expect(await v1.json()).toEqual({ status: 'pending' });
    const v2 = await postVerify(mb.token, replay);
    expect(v2.status).toBe(200);
    expect(await v2.json()).toEqual({ status: 'verified', winner: 1, boutWinners: [1, 1] });

    const wsMessages = a.sent + b.sent + ra.sent + rb.sent;
    process.stderr.write(`\nrequests for one whole match: ${requests} HTTP/upgrade + ${wsMessages} WS = ${requests + wsMessages}\n`);
    expect(requests + wsMessages).toBeLessThanOrEqual(20);
  });
});

describe('MatchmakerDO', () => {
  it('keeps Bo1 and Bo3 queues apart, "any" bridges them', async () => {
    const x = await ws('/mm');
    const y = await ws('/mm');
    x.send({ t: 'join', pref: 'bo1', trophies: 500 });
    y.send({ t: 'join', pref: 'bo3', trophies: 500 });
    expect((await x.next()).t).toBe('queued');
    expect((await y.next()).t).toBe('queued');
    await new Promise((r) => setTimeout(r, 200));
    const z = await ws('/mm');
    z.send({ t: 'join', pref: 'any', trophies: 520 });
    expect((await z.next()).t).toBe('queued');
    const mz = await z.next();
    expect(mz.t).toBe('match');
    // z matched exactly one of them; the other one switches to 'any' and is still waiting.
    const [matched, waiting] = mz.fmt === 1 ? [x, y] : [y, x];
    expect((await matched.next()).t).toBe('match');
    waiting.send({ t: 'switch', pref: 'any' });
    expect(await waiting.next()).toEqual({ t: 'queued', pref: 'any' });
    waiting.ws.close();
  });

  it('does not match far-apart trophy bands immediately', async () => {
    const lo = await ws('/mm');
    const hi = await ws('/mm');
    lo.send({ t: 'join', pref: 'bo1', trophies: 0 });
    hi.send({ t: 'join', pref: 'bo1', trophies: 3000 });
    expect((await lo.next()).t).toBe('queued');
    expect((await hi.next()).t).toBe('queued');
    await expect(lo.next(500)).rejects.toThrow('timeout');
    lo.ws.close();
    hi.ws.close();
  });

  it('offers the other format after 10 s without a match (bible §4.9)', async () => {
    const solo = await ws('/mm');
    solo.send({ t: 'join', pref: 'bo3', trophies: 9000 });
    expect((await solo.next()).t).toBe('queued');
    expect(await solo.next(15_000)).toEqual({ t: 'offerOther', pref: 'bo1' });
    solo.ws.close();
  }, 20_000);

  it('validates messages and caps them per socket', async () => {
    const c = await ws('/mm');
    c.send('not json');
    expect(await c.next()).toEqual({ t: 'error', code: 'bad_message' });
    c.send({ t: 'join', pref: 'bo1', trophies: -5 });
    expect(await c.next()).toEqual({ t: 'error', code: 'bad_message' });
    c.send({ t: 'join', pref: 'bo1', trophies: 10, extra: 'x' });
    expect(await c.next()).toEqual({ t: 'error', code: 'bad_message' });
    c.send({ t: 'switch', pref: 'bo3' });
    expect(await c.next()).toEqual({ t: 'error', code: 'not_queued' });
    c.send({ t: 'join', pref: 'bo1', trophies: 77777 });
    expect((await c.next()).t).toBe('queued');
    c.send({ t: 'join', pref: 'bo1', trophies: 1 });
    expect(await c.next()).toEqual({ t: 'error', code: 'already_joined' });
    c.send({ t: 'switch', pref: 'bo3' }); // 7th message
    const closed = await c.waitClosed();
    expect(closed?.code).toBe(1008);
  });
});

describe('RoomDO signaling', () => {
  async function room(fmt: 1 | 3 = 1) {
    const r = await (await http('/friend', { method: 'POST', body: JSON.stringify({ fmt }) })).json() as any;
    const g = await (await http(`/friend/${r.room}/join`, { method: 'POST' })).json() as any;
    return { host: r, guest: g };
  }

  it('friend links: create, join once, 409 when full, 404 / 400 for bad rooms', async () => {
    const created = await (await http('/friend', { method: 'POST', body: '{"fmt":3}' })).json() as any;
    expect(created).toMatchObject({ fmt: 3, link: `/f/${created.room}?fmt=3` });
    const j1 = await http(`/friend/${created.room}/join`, { method: 'POST' });
    expect(await j1.json()).toMatchObject({ room: created.room, fmt: 3 });
    expect((await http(`/friend/${created.room}/join`, { method: 'POST' })).status).toBe(409);
    expect((await http(`/friend/${'0'.repeat(32)}/join`, { method: 'POST' })).status).toBe(404);
    expect((await http('/friend/../../x/join', { method: 'POST' })).status).toBe(404);
    expect((await http('/friend/ZZZ/join', { method: 'POST' })).status).toBe(400);
    expect((await http('/friend', { method: 'POST', body: '{"fmt":2}' })).status).toBe(400);
    expect((await http('/friend', { method: 'POST', body: 'x'.repeat(1000) })).status).toBe(400);
  });

  it('rejects missing, forged, expired and other-room tokens', async () => {
    const { host } = await room();
    const other = await room();
    const tryWs = (q: string) => http(`/room/${host.room}${q}`, { headers: { Upgrade: 'websocket' } });
    expect((await tryWs('')).status).toBe(403);
    expect((await tryWs(`?token=${host.token}x`)).status).toBe(403);
    expect((await tryWs(`?token=${other.host.token}`)).status).toBe(403);
    const forged = await mintToken('another-secret-0123456789abcdefghijklmnop', { r: host.room, s: 0, f: 1 });
    expect((await tryWs(`?token=${forged}`)).status).toBe(403);
    const expired = await mintToken(SECRET, { r: host.room, s: 0, f: 1 }, Math.floor(Date.now() / 1000) - 3600);
    expect((await tryWs(`?token=${expired}`)).status).toBe(403);
    expect((await tryWs(`?token=${host.token}`)).status).toBe(101);
  });

  it('enforces roles, validates SDP, holds an early offer for a late answerer', async () => {
    const { host, guest } = await room();
    const h = await ws(`/room/${host.room}?token=${host.token}`);
    expect((await h.next()).t).toBe('joined');
    h.send({ t: 'sdp', kind: 'answer', sdp: 'v=0\r\n' });
    expect(await h.next()).toEqual({ t: 'error', code: 'wrong_role' });
    h.send({ t: 'sdp', kind: 'offer', sdp: 'not an sdp' });
    expect(await h.next()).toEqual({ t: 'error', code: 'bad_message' });
    h.send({ t: 'sdp', kind: 'offer', sdp: 'v=0\r\n' + 'a'.repeat(20_000) });
    expect(await h.next()).toEqual({ t: 'error', code: 'bad_message' });
    h.send({ t: 'sdp', kind: 'offer', sdp: 'v=0\r\nearly\r\n' });
    const g = await ws(`/room/${guest.room}?token=${guest.token}`);
    expect(await g.next()).toMatchObject({ t: 'joined', slot: 1, peerPresent: true });
    expect(await g.next()).toEqual({ t: 'sdp', kind: 'offer', sdp: 'v=0\r\nearly\r\n' });
    g.send({ t: 'sdp', kind: 'offer', sdp: 'v=0\r\n' });
    expect(await g.next()).toEqual({ t: 'error', code: 'wrong_role' });
    g.send({ t: 'ice', candidates: ['candidate:1 1 udp 1 127.0.0.1 5000 typ host'] });
    expect(await h.next()).toEqual({ t: 'peer', present: true });
    expect(await h.next()).toMatchObject({ t: 'ice' });
    g.send({ t: 'ice', candidates: ['javascript:alert(1)'] });
    expect(await g.next()).toEqual({ t: 'error', code: 'bad_message' });
    g.ws.close(1000);
    expect(await h.next()).toEqual({ t: 'peer', present: false });
  });

  it('a reconnect replaces the old socket; reconnects and messages are capped', async () => {
    const { host, guest } = await room();
    const first = await ws(`/room/${host.room}?token=${host.token}`);
    await first.next();
    const g = await ws(`/room/${guest.room}?token=${guest.token}`);
    expect((await g.next()).t).toBe('joined');
    expect(await first.next()).toEqual({ t: 'peer', present: true });
    const second = await ws(`/room/${host.room}?token=${host.token}`);
    expect(await second.next()).toMatchObject({ t: 'joined', slot: 0, peerPresent: true });
    expect(await first.next()).toEqual({ t: 'error', code: 'replaced' });
    expect(await g.next()).toEqual({ t: 'peer', present: true });
    // The replaced socket can no longer reach the peer.
    first.send({ t: 'sdp', kind: 'offer', sdp: 'v=0\r\nstale\r\n' });
    await expect(g.next(500)).rejects.toThrow('timeout');
    second.send({ t: 'sdp', kind: 'offer', sdp: 'v=0\r\nfresh\r\n' });
    expect(await g.next()).toEqual({ t: 'sdp', kind: 'offer', sdp: 'v=0\r\nfresh\r\n' });
    await (await ws(`/room/${host.room}?token=${host.token}`)).next();
    await (await ws(`/room/${host.room}?token=${host.token}`)).next();
    const fifth = await http(`/room/${host.room}?token=${host.token}`, { headers: { Upgrade: 'websocket' } });
    expect(fifth.status).toBe(429);

    const r2 = await room();
    const spam = await ws(`/room/${r2.host.room}?token=${r2.host.token}`);
    await spam.next();
    for (let i = 0; i < 21; i++) spam.send({ t: 'ice', candidates: [''] });
    expect((await spam.waitClosed())?.code).toBe(1008);
  });
});

describe('/verify', () => {
  async function seededRoom(fmt: 1 | 3 = 1) {
    const host = await (await http('/friend', { method: 'POST', body: JSON.stringify({ fmt }) })).json() as any;
    const guest = await (await http(`/friend/${host.room}/join`, { method: 'POST' })).json() as any;
    const h = await ws(`/room/${host.room}?token=${host.token}`);
    const joined = await h.next();
    h.ws.close();
    return { host, guest, seed: joined.seed as number };
  }

  it('disputes mismatched replays and never names a winner', async () => {
    const { host, guest, seed } = await seededRoom();
    expect(await (await postVerify(host.token, bo1Replay(seed))).json()).toEqual({ status: 'pending' });
    const res = await postVerify(guest.token, bo1Replay(seed, 1, true));
    expect(await res.json()).toEqual({ status: 'disputed' });
  });

  it('one submission per slot; wrong seed / format / garbage are rejected', async () => {
    const { host, guest, seed } = await seededRoom();
    const bad = await postVerify(host.token, bo1Replay(seed + 1));
    expect(bad.status).toBe(422);
    expect(await bad.json()).toEqual({ status: 'pending', error: 'seed mismatch' });
    expect((await postVerify(host.token, bo1Replay(seed))).status).toBe(409);
    const fmt = await postVerify(guest.token, bo1Replay(seed, 3));
    expect(await fmt.json()).toEqual({ status: 'invalid', error: 'format mismatch' });

    const r2 = await seededRoom();
    const junk = await postVerify(r2.host.token, Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]));
    expect(await junk.json()).toMatchObject({ error: 'bad magic' });
  });

  it('auth and size limits', async () => {
    const { host } = await seededRoom();
    expect((await postVerify('nope', bo1Replay(1))).status).toBe(403);
    const big = new Uint8Array(17 * 1024);
    expect((await postVerify(host.token, big)).status).toBe(413);
    // No Content-Length (streamed body): refused before reading.
    const stream = new ReadableStream({ start(c) { c.enqueue(big); c.close(); } });
    const chunked = await http('/verify', { method: 'POST', headers: { Authorization: `Bearer ${host.token}` }, body: stream, duplex: 'half' } as any);
    expect(chunked.status).toBe(413);
  });
});

describe('rate limits', () => {
  it('per-IP token bucket on room creation', async () => {
    const ip = '203.0.113.9';
    const codes: number[] = [];
    for (let i = 0; i < 8; i++) codes.push((await http('/friend', { method: 'POST', body: '{"fmt":1}', ip })).status);
    expect(codes.slice(0, 6).every((c) => c === 200)).toBe(true);
    expect(codes.slice(6)).toEqual([429, 429]);
  });
});
