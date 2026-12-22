// One regression test per weakness in games/thumb-war/docs/SECURITY.md (ids in the test names).
// Local Miniflare only. Each of these failed against the code it hardens.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Miniflare } from 'miniflare';
import { RateLimiter } from '../src/ratelimit.ts';
import { mintToken } from '../src/token.ts';
import { Api, freshIp, replay, sleep } from './support.ts';
import { SECRET, startWorker } from './worker.ts';

let mf: Miniflare;
let api: Api;
const logs: string[] = [];

beforeAll(async () => {
  mf = await startWorker({
    registry: 'sim-registry.hostile.ts',
    vars: { ALLOWED_ORIGINS: 'https://play.example, https://preview.example' },
    onLog: (l) => logs.push(l),
  });
  api = new Api(mf);
}, 60_000);
afterAll(async () => {
  await mf?.dispose();
});

describe('matchmaker', () => {
  it('S1: simultaneous joins never put one player in two matches', async () => {
    const n = 40;
    const clients = await Promise.all(Array.from({ length: n }, () => api.ws('/mm')));
    for (const c of clients) c.send({ t: 'join', pref: 'bo1', trophies: 5_000 });
    const matches = await Promise.all(
      clients.map(async (c) => {
        const got: any[] = [];
        for (;;) {
          const m = await c.next(5_000).catch(() => null);
          if (!m || m.t === '__closed') return got;
          if (m.t === 'match') got.push(m);
        }
      }),
    );
    expect(matches.map((m) => m.length)).toEqual(new Array(n).fill(1));
    const rooms = new Map<string, number[]>();
    for (const [m] of matches) rooms.set(m.room, [...(rooms.get(m.room) ?? []), m.slot]);
    expect(rooms.size).toBe(n / 2);
    for (const slots of rooms.values()) expect(slots.sort()).toEqual([0, 1]);
  }, 20_000);

  it('S2: one address holds at most 4 queue places, and sockets that never join lose theirs', async () => {
    const ip = freshIp();
    const status = async (from: string) => {
      const r = await api.http('/mm', { ip: from, headers: { Upgrade: 'websocket' } });
      r.webSocket?.accept();
      r.webSocket?.close();
      return r.status;
    };
    for (let i = 0; i < 4; i++) await api.ws('/mm', { ip });
    expect(await status(ip)).toBe(429);
    expect(await status(freshIp())).toBe(101); // someone else still gets in
    // Not asserted: the idle client seeing the close. Local workerd doesn't deliver a server close to a
    // hibernatable socket that never sent a frame; the place is freed regardless.
    await sleep(10_200);
    expect(await status(ip)).toBe(101);
  }, 20_000);
});

describe('/verify', () => {
  it('S3: concurrent different uploads from one slot: exactly one counts', async () => {
    const { host, guest, seed } = await api.seededRoom();
    const bodies = Array.from({ length: 6 }, (_, i) => replay(seed, { variant: i * 3 + 1 }));
    const results = await Promise.all(bodies.map((b) => api.verify(host.token, b)));
    const accepted = results.map((r, i) => (r.status === 200 ? i : -1)).filter((i) => i >= 0);
    expect(accepted).toHaveLength(1);
    // The accepted one is the one on record: the guest agreeing with it verifies the match.
    expect(await (await api.verify(guest.token, bodies[accepted[0]!]!)).json()).toMatchObject({ status: 'verified' });
  });

  it('S4: re-sending the same replay is idempotent and returns the current status', async () => {
    const { host, guest, seed } = await api.seededRoom();
    const r = replay(seed);
    expect(await (await api.verify(host.token, r)).json()).toEqual({ status: 'pending' });
    const retry = await api.verify(host.token, r);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual({ status: 'pending' });
    await api.verify(guest.token, r);
    // The first uploader can now learn the outcome.
    expect(await (await api.verify(host.token, r)).json()).toEqual({ status: 'verified', winner: 1, boutWinners: [1] });
    // A different replay is still refused and changes nothing.
    expect((await api.verify(host.token, replay(seed, { variant: 5 }))).status).toBe(409);
    expect(await (await api.verify(guest.token, r)).json()).toMatchObject({ status: 'verified' });
  });

  it('S5: a replay that makes the sim throw uses up the attempt instead of being a free retry', async () => {
    const { host, seed } = await api.seededRoom();
    const bad = await api.verify(host.token, replay(seed, { style: 200 }));
    expect(bad.status).toBe(422);
    expect(await bad.json()).toEqual({ status: 'pending', error: 'simulation error' });
    expect((await api.verify(host.token, replay(seed, { style: 201 }))).status).toBe(409);
  });
});

describe('edge of the Worker', () => {
  it('S6: IPv6 clients are limited per /64, not per address', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 8; i++) {
      codes.push((await api.http('/friend', { method: 'POST', body: '{"fmt":1}', ip: `2001:db8:1:2:${i + 1}::9` })).status);
    }
    expect(codes.slice(6)).toEqual([429, 429]);
    expect((await api.http('/friend', { method: 'POST', body: '{"fmt":1}', ip: '2001:db8:1:3::9' })).status).toBe(200);
  });

  it('S7: filling the limiter table does not reset an address that is already limited', () => {
    const l = new RateLimiter();
    for (let i = 0; i < 6; i++) expect(l.take('friend', '192.0.2.1', 0)).toBe(true);
    expect(l.take('friend', '192.0.2.1', 0)).toBe(false);
    for (let i = 0; i < 10_050; i++) {
      l.take('friend', `198.51.${i >> 8}.${i & 255}`, 1);
      if (i % 1000 === 0) expect(l.take('friend', '192.0.2.1', 1)).toBe(false);
    }
    expect(l.take('friend', '192.0.2.1', 1)).toBe(false);
  });

  it('S8: other websites cannot use the backend; same-origin, listed and non-browser clients can', async () => {
    const mm = async (origin?: string) => {
      const r = await api.http('/mm', { headers: { Upgrade: 'websocket', ...(origin ? { Origin: origin } : {}) } });
      if (r.webSocket) {
        r.webSocket.accept();
        r.webSocket.close();
      }
      return r.status;
    };
    expect(await mm('https://evil.example')).toBe(403);
    expect(await mm('null')).toBe(403);
    expect(await mm('https://play.example.evil.example')).toBe(403);
    expect(await mm('http://localhost')).toBe(101);
    expect(await mm('https://preview.example')).toBe(101);
    expect(await mm()).toBe(101);
    const post = await api.http('/friend', { method: 'POST', body: '{"fmt":1}', headers: { Origin: 'https://evil.example' } });
    expect(post.status).toBe(403);
  });

  it('S9: logs carry no address, token, room id or replay detail', async () => {
    const ip = '203.0.113.77';
    const { host, seed } = await api.seededRoom();
    await api.http('/friend', { method: 'POST', body: '{"fmt":1', ip });
    await api.verify(host.token, replay(seed, { style: 250 }));
    await api.http(`/room/${host.room}?token=${host.token}x`, { headers: { Upgrade: 'websocket' }, ip });
    await sleep(200);
    // An operator still needs to see that something failed (and this proves the capture works).
    const all = logs.join('\n');
    expect(all).toContain('verify: simulation error');
    for (const secret of [ip, host.room, host.token, SECRET, 'unknown style']) expect(all).not.toContain(secret);
  });
});

describe('rooms', () => {
  it('S10: a friend token cannot create a room that does not exist', async () => {
    const room = 'ab'.repeat(16);
    const token = await mintToken(SECRET, { r: room, s: 1, f: 1, k: 'f' } as any);
    const res = await api.http(`/room/${room}?token=${token}`, { headers: { Upgrade: 'websocket' } });
    expect(res.status).toBe(410);
  });

  it('S11: grossly oversized frames close the socket', async () => {
    const { host } = await api.friendRoom();
    const h = await api.room(host);
    await h.next();
    h.send('x'.repeat(200_000));
    expect((await h.waitClosed())?.code).toBe(1009);
    const q = await api.ws('/mm');
    q.send('x'.repeat(200_000));
    expect((await q.waitClosed())?.code).toBe(1009);
  });

  it('room ids and tokens: 128 random bits, tampering with any claim fails', async () => {
    const ids = await Promise.all(Array.from({ length: 50 }, () => api.createFriend().then((r) => r.room as string)));
    expect(new Set(ids).size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{32}$/);
    const { host } = await api.friendRoom();
    const [payload, sig] = host.token.split('.');
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    for (const change of [{ s: 1 }, { f: 3 }, { e: claims.e + 9999 }]) {
      const p = Buffer.from(JSON.stringify({ ...claims, ...change })).toString('base64url');
      expect((await api.http(`/room/${host.room}?token=${p}.${sig}`, { headers: { Upgrade: 'websocket' } })).status).toBe(403);
    }
  });
});
