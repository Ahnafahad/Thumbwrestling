// Failure drills (docs/SECURITY.md): what happens when a connection, a player, a Durable Object or a
// clock misbehaves. Local Miniflare with shortened timeouts (limits.fast.ts: rooms live 3 s).
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Miniflare } from 'miniflare';
import { createLossyPair, RollbackSession, VirtualClock } from '@thumb-war/net';
import { createMockSim } from '../../../packages/net/test/mock-sim.ts';
import { mintToken, verifyToken } from '../src/token.ts';
import { Api, freshIp, replay, sleep } from './support.ts';
import { SECRET, startWorker } from './worker.ts';

let mf: Miniflare;
let api: Api;
const offer = (n: string) => ({ t: 'sdp', kind: 'offer', sdp: `v=0\r\noffer ${n}\r\n` });
const answer = (n: string) => ({ t: 'sdp', kind: 'answer', sdp: `v=0\r\nanswer ${n}\r\n` });

beforeAll(async () => {
  mf = await startWorker({ limits: 'limits.fast.ts' });
  api = new Api(mf);
}, 60_000);
afterAll(async () => {
  await mf?.dispose();
});

describe('signaling drops', () => {
  it('guest drops after the offer, before answering: host is told, re-offers, handshake completes', async () => {
    const { host, guest } = await api.friendRoom();
    const h = await api.room(host);
    const { seed } = await h.next();
    const g1 = await api.room(guest);
    await g1.next();
    expect(await h.next()).toEqual({ t: 'peer', present: true });
    h.send(offer('1'));
    expect(await g1.next()).toEqual(offer('1'));
    g1.ws.close();
    expect(await h.next()).toEqual({ t: 'peer', present: false });
    const g2 = await api.room(guest);
    expect(await g2.next()).toMatchObject({ t: 'joined', slot: 1, seed, peerPresent: true });
    expect(await h.next()).toEqual({ t: 'peer', present: true });
    h.send(offer('2'));
    expect(await g2.next()).toEqual(offer('2'));
    g2.send(answer('2'));
    expect(await h.next()).toEqual(answer('2'));
  });

  it('host drops while the answer is in flight: the answer is held and delivered on reconnect', async () => {
    const { host, guest } = await api.friendRoom();
    const h1 = await api.room(host);
    await h1.next();
    const g = await api.room(guest);
    await g.next();
    h1.send(offer('1'));
    await g.next();
    h1.ws.close();
    expect(await g.next()).toEqual({ t: 'peer', present: false });
    g.send(answer('1'));
    await sleep(50);
    const h2 = await api.room(host);
    expect(await h2.next()).toMatchObject({ t: 'joined', slot: 0 });
    expect(await h2.next()).toEqual(answer('1'));
  });

  it('both players reconnect at once: same seed, both present, a fresh handshake works', async () => {
    const { host, guest } = await api.friendRoom();
    const h1 = await api.room(host);
    const g1 = await api.room(guest);
    const { seed } = await h1.next();
    h1.ws.close();
    g1.ws.close();
    await sleep(50);
    const [h2, g2] = await Promise.all([api.room(host), api.room(guest)]);
    expect((await h2.next()).seed).toBe(seed);
    expect((await g2.next()).seed).toBe(seed);
    h2.send(offer('again'));
    expect(await g2.next()).toEqual(offer('again'));
    g2.send(answer('again'));
    let m = await h2.next();
    if (m.t === 'peer') m = await h2.next(); // whichever connected first is told about the other
    expect(m).toEqual(answer('again'));
  });
});

describe('quitting, withholding, late results', () => {
  it('a withheld result stays pending, names no winner, and the room is gone after its TTL', async () => {
    const { host, guest, seed } = await api.seededRoom();
    expect(await (await api.verify(host.token, replay(seed))).json()).toEqual({ status: 'pending' });
    await sleep(3_300);
    expect((await api.verify(guest.token, replay(seed))).status).toBe(404);
    // Tokens are still in date, but they can't bring the friend room back (with a new seed).
    for (const t of [host, guest]) {
      expect((await api.http(`/room/${t.room}?token=${t.token}`, { headers: { Upgrade: 'websocket' } })).status).toBe(410);
    }
  }, 10_000);

  it('a friend who joins late still gets a full room lifetime', async () => {
    const host = await api.createFriend();
    await sleep(2_000);
    const guest: any = await (await api.http(`/friend/${host.room}/join`, { method: 'POST' })).json();
    await sleep(2_000); // 4 s after creation, 2 s after joining
    const h = await api.room(host);
    const { seed } = await h.next();
    await api.verify(host.token, replay(seed));
    expect(await (await api.verify(guest.token, replay(seed))).json()).toMatchObject({ status: 'verified' });
  }, 10_000);
});

describe('server restart', () => {
  it('rooms, held offers and submitted results survive; the queue is rebuilt by rejoining', async () => {
    const persist = await mkdtemp(join(tmpdir(), 'thumb-war-do-'));
    let one = await startWorker({ persist });
    try {
      let a = new Api(one);
      const { host, guest } = await a.friendRoom();
      const h = await a.room(host);
      const { seed } = await h.next();
      h.send(offer('before restart'));
      const q = await a.ws('/mm');
      q.send({ t: 'join', pref: 'bo1', trophies: 0 });
      await q.next();
      await a.verify(host.token, replay(seed));
      await one.dispose();

      one = await startWorker({ persist });
      a = new Api(one);
      const g = await a.room(guest);
      expect(await g.next()).toMatchObject({ t: 'joined', slot: 1, seed, peerPresent: false });
      expect(await g.next()).toEqual(offer('before restart'));
      expect(await (await a.verify(guest.token, replay(seed))).json()).toMatchObject({ status: 'verified', winner: 1 });
      // The old waiter is gone; two players who (re)join are matched with each other, not with a ghost.
      const [x, y] = [await a.ws('/mm'), await a.ws('/mm')];
      for (const c of [x, y]) c.send({ t: 'join', pref: 'bo1', trophies: 0 });
      for (const c of [x, y]) expect((await c.next()).t).toBe('queued');
      const [mx, my] = [await x.next(), await y.next()];
      expect(mx).toMatchObject({ t: 'match' });
      expect(my.room).toBe(mx.room);
    } finally {
      await one.dispose();
      await rm(persist, { recursive: true, force: true });
    }
  }, 30_000);
});

describe('version mismatch', () => {
  it('the matchmaker refuses versions the server cannot verify and never pairs different ones', async () => {
    const old = await api.ws('/mm?v=mock-0');
    expect(await old.next()).toEqual({ t: 'error', code: 'version_unsupported' });
    expect((await api.http('/mm?v=%00', { headers: { Upgrade: 'websocket' } })).status).toBe(400);
    const silent = await api.ws('/mm');
    const current = await api.ws('/mm?v=mock-1');
    for (const c of [silent, current]) c.send({ t: 'join', pref: 'bo1', trophies: 7_000 });
    for (const c of [silent, current]) expect((await c.next()).t).toBe('queued');
    await expect(current.next(400)).rejects.toThrow('timeout');
    const third = await api.ws('/mm?v=mock-1');
    third.send({ t: 'join', pref: 'bo1', trophies: 7_000 });
    expect(await current.next()).toMatchObject({ t: 'match', slot: 0 });
    silent.ws.close();
  });

  it('friends on different versions are told before WebRTC starts', async () => {
    const { host, guest } = await api.friendRoom();
    const h = await api.room(host, '&v=mock-1');
    await h.next();
    const g = await api.room(guest, '&v=mock-0');
    expect(await g.next()).toEqual({ t: 'error', code: 'version_mismatch' });
    expect(await h.next()).toEqual({ t: 'error', code: 'version_mismatch' });
  });
});

describe('clock skew', () => {
  it('tokens only use server clocks: minutes of skew between locations are harmless, expiry still holds', async () => {
    const now = Math.floor(Date.now() / 1000);
    const claims = { r: 'cd'.repeat(16), s: 0, f: 1 } as const;
    for (const skew of [-120, 120]) expect(await verifyToken(SECRET, await mintToken(SECRET, claims, now + skew), now)).toMatchObject(claims);
    expect(await verifyToken(SECRET, await mintToken(SECRET, claims, now - 901), now)).toBeNull();
  });

  it('players whose clocks differ by hours, one running 0.5% fast, still finish in sync', () => {
    const clock = new VirtualClock();
    const link = createLossyPair({ rttMs: 80, jitterMs: 20, loss: 0.02 }, clock, 11);
    const sim = createMockSim(1800);
    const params = { seed: 11, styleP1: 0, styleP2: 0, bout: 0 };
    const a = new RollbackSession({ sim, params, localPlayer: 1, transport: link.a, clock });
    const skewed = { now: () => clock.now() * 1.005 + 5 * 3_600_000 };
    const b = new RollbackSession({ sim, params, localPlayer: 2, transport: link.b, clock: skewed });
    const step = 1000 / 60;
    for (let ta = 0, tb = 3, i = 0; i < 6_000 && !(a.status === 'finished' && b.status === 'finished'); i++) {
      if (ta <= tb) {
        clock.set(ta);
        a.tick(i % 23 === 0 ? 0x2e : 0);
        ta += step;
      } else {
        clock.set(tb);
        b.tick(i % 31 === 0 ? 0x4c : 0);
        tb += step / 1.005;
      }
    }
    expect([a.status, b.status]).toEqual(['finished', 'finished']);
    expect(sim.checksum(a.state)).toBe(sim.checksum(b.state));
    expect(a.replayInputs()).toEqual(b.replayInputs());
  });
});

describe('edge rate-limit binding', () => {
  it('applies on top of the per-isolate limiter, per route and client', async () => {
    const w = await startWorker({ edgeLimit: 2 });
    try {
      const a = new Api(w);
      const ip = freshIp();
      const post = (from: string) => a.http('/friend', { method: 'POST', body: '{"fmt":1}', ip: from }).then((r) => r.status);
      expect([await post(ip), await post(ip), await post(ip)]).toEqual([200, 200, 429]);
      expect(await post(freshIp())).toBe(200);
    } finally {
      await w.dispose();
    }
  }, 20_000);
});
