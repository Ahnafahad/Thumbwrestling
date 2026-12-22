// PlayerDO: accounts, shop, backup, and above all who gets paid for what. Local Miniflare, mock sim.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Miniflare } from 'miniflare';
import { formatBackupCode, hashDeviceSecret, parseBackupCode } from '@thumb-war/meta';
import { mintTicket, verifyTicket } from '../src/ticket.ts';
import { mintToken, verifyToken } from '../src/token.ts';
import { Api, freshIp, replay, sleep } from './support.ts';
import { SECRET, startWorker } from './worker.ts';

interface Player { playerId: string; deviceSecret: string; ticket: string; profile: any }
let mf: Miniflare;
let api: Api;
const logs: string[] = [];
const secrets: string[] = [];

const create = async (a = api): Promise<Player> => {
  const p: any = await (await a.http('/player', { method: 'POST' })).json();
  secrets.push(p.deviceSecret, p.playerId);
  return p;
};
const auth = (p: { playerId: string; deviceSecret: string }) => ({ Authorization: `Bearer ${p.playerId}.${p.deviceSecret}` });
const me = async (p: Player, a = api) => ((await (await a.http('/player', { headers: auth(p) })).json()) as any).profile;
const op = async (p: Player, action: string, body?: unknown, a = api) => {
  const r = await a.http(`/player/${action}`, { method: 'POST', headers: auth(p), body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: (await r.json()) as any };
};
/** A Quick Match between two players, up to a shared seed. `a` always gets slot 0. */
async function quickMatch(a: Player, b: Player, w = api) {
  const [x, y] = [await w.ws(`/mm?ticket=${a.ticket}`), await w.ws(`/mm?ticket=${b.ticket}`)];
  const tokens: any[] = [];
  x.send({ t: 'join', pref: 'bo1', trophies: 0 });
  await x.next();
  y.send({ t: 'join', pref: 'bo1', trophies: 0 });
  await y.next();
  for (const c of [x, y]) tokens.push(await c.next());
  const [ra, rb] = [await w.room(tokens[0]), await w.room(tokens[1])];
  const { seed } = await ra.next();
  ra.ws.close();
  rb.ws.close();
  return { ta: tokens[0], tb: tokens[1], seed: seed as number };
}
/** Plays a Quick Match that `winner` (slot 0) wins; returns both final answers. */
async function win(winner: Player, loser: Player, w = api) {
  const m = await quickMatch(winner, loser, w);
  const r = replay(m.seed);
  const first: any = await (await w.verify(m.tb.token, r)).json();
  const second: any = await (await w.verify(m.ta.token, r)).json();
  return { ...m, r, first, second };
}

beforeAll(async () => {
  mf = await startWorker({ entry: '../test/entry.crashy.ts', limits: 'limits.fast.ts', economy: 'economy.rich.ts', vars: { PAYOUTS: 'on' }, onLog: (l) => logs.push(l) });
  api = new Api(mf);
}, 60_000);
afterAll(async () => {
  await mf?.dispose();
});

describe('accounts', () => {
  it('creates an account, returns the secret once and never exposes credentials or the ledger', async () => {
    const p = await create();
    expect(p.playerId).toMatch(/^P[0-9A-Z]{16}$/);
    const res = await api.http('/player', { headers: auth(p) });
    const text = await res.text();
    expect(JSON.parse(text)).toMatchObject({ profile: { playerId: p.playerId, trophies: 0, coins: 0, backupActive: false } });
    for (const s of ['auth', 'ledger', 'Hash', p.deviceSecret]) expect(text).not.toContain(s);
  });

  it('wrong, missing or someone else\'s secret: 401, the same answer as for a player that does not exist', async () => {
    const [p, q] = [await create(), await create()];
    const tries = [
      { ...p, deviceSecret: q.deviceSecret },
      { ...p, deviceSecret: `${p.deviceSecret.slice(0, -1)}_` },
      { playerId: `P${'0'.repeat(16)}`, deviceSecret: p.deviceSecret },
    ];
    for (const t of tries) {
      for (const [path, method] of [['/player', 'GET'], ['/player/backup', 'POST']] as const) {
        const r = await api.http(path, { method, headers: auth(t) });
        expect([r.status, await r.json()]).toEqual([401, { error: 'AUTH_FAILED' }]);
      }
    }
    expect((await api.http('/player')).status).toBe(401);
    expect((await api.http('/player', { headers: { Authorization: `Bearer ${p.ticket}` } })).status).toBe(401); // a ticket can't read a profile
  });

  it('account creation is limited per address', async () => {
    const ip = freshIp();
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await api.http('/player', { method: 'POST', ip })).status);
    expect(codes).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it('flags and equip persist; unknown operations and bad bodies are refused', async () => {
    const p = await create();
    expect((await op(p, 'flag', { key: 'onboarded', value: 1 })).status).toBe(200);
    expect((await me(p)).flags).toEqual({ onboarded: 1 });
    expect((await op(p, 'equip', { slot: 'wrap', itemId: 'wrap-01' })).body).toEqual({ error: 'NOT_OWNED' });
    for (const bad of ['applyResult', 'result', 'constructor', 'toString', '__proto__']) expect((await op(p, bad, {})).status).toBe(404);
    expect((await op(p, 'purchase', [])).status).toBe(400);
    expect((await op(p, 'flag', { key: 'x'.repeat(2_000), value: 1 })).status).toBe(400);
  });
});

describe('tickets', () => {
  it('are not room tokens, expire, and fail loudly when invalid', async () => {
    const p = await create();
    expect(await verifyTicket(SECRET, p.ticket)).toMatchObject({ p: p.playerId, t: 0 });
    expect(await verifyToken(SECRET, p.ticket)).toBeNull();
    expect(await verifyTicket(SECRET, await mintToken(SECRET, { r: 'ab'.repeat(16), s: 0, f: 1, p: p.playerId }))).toBeNull();
    const old = await mintTicket(SECRET, p.playerId, 0, Math.floor(Date.now() / 1000) - 7 * 3600);
    const forged = await mintTicket('another-secret-0123456789abcdefghijklmnop', p.playerId, 0);
    for (const t of [old, forged, 'junk', `${p.ticket}x`]) {
      expect(await (await api.ws(`/mm?ticket=${t}`)).next()).toEqual({ t: 'error', code: 'ticket_invalid' });
      expect((await api.http('/friend', { method: 'POST', body: '{"fmt":1}', headers: { Authorization: `Bearer ${t}` } })).status).toBe(403);
    }
  });

  it('matchmaking uses the trophies the server signed, not the ones the client claims', async () => {
    const [p, q] = [await create(), await create()];
    const high = await mintTicket(SECRET, p.playerId, 9_000);
    const a = await api.ws(`/mm?ticket=${high}`);
    const b = await api.ws(`/mm?ticket=${q.ticket}`);
    for (const c of [a, b]) c.send({ t: 'join', pref: 'bo3', trophies: 0 });
    for (const c of [a, b]) expect((await c.next()).t).toBe('queued');
    await expect(b.next(500)).rejects.toThrow('timeout');
    for (const c of [a, b]) c.ws.close();
  });
});

describe('results', () => {
  it('a verified Quick Match pays both players once, and each sees only their own reward', async () => {
    const [a, b] = [await create(), await create()];
    const m = await win(a, b);
    expect(m.first).toEqual({ status: 'pending' });
    expect(m.second).toMatchObject({ status: 'verified', winner: 1, reward: { trophiesDelta: 18, coinsDelta: 150, trophies: 18 } });
    // The first uploader asks again and learns their own side.
    const again: any = await (await api.verify(m.tb.token, m.r)).json();
    expect(again.reward).toMatchObject({ trophiesDelta: 0, coinsDelta: 8 });
    expect(JSON.stringify(again)).not.toContain(a.playerId);
    expect(await me(a)).toMatchObject({ trophies: 18, coins: 150, stats: { matches: 1, wins: 1 } });
    expect(await me(b)).toMatchObject({ trophies: 0, coins: 8, stats: { matches: 1, losses: 1 } });
  });

  it('repeated and simultaneous uploads pay once', async () => {
    const [a, b] = [await create(), await create()];
    const m = await quickMatch(a, b);
    const r = replay(m.seed);
    await Promise.all(Array.from({ length: 12 }, (_, i) => api.verify(i % 2 ? m.ta.token : m.tb.token, r).then((x) => x.text())));
    for (let i = 0; i < 3; i++) await (await api.verify(m.ta.token, r)).text();
    expect(await me(a)).toMatchObject({ trophies: 18, coins: 150, stats: { matches: 1 } });
    expect(await me(b)).toMatchObject({ coins: 8, stats: { matches: 1 } });
  });

  it('pays nothing for one-sided, disputed or invalid results', async () => {
    const [a, b] = [await create(), await create()];
    const one = await quickMatch(a, b);
    await api.verify(one.ta.token, replay(one.seed));
    const two = await quickMatch(a, b);
    await api.verify(two.ta.token, replay(two.seed));
    expect(await (await api.verify(two.tb.token, replay(two.seed, { variant: 4 }))).json()).toEqual({ status: 'disputed' });
    const three = await quickMatch(a, b);
    for (const t of [three.ta, three.tb]) await api.verify(t.token, replay(three.seed + 1));
    for (const p of [a, b]) expect(await me(p)).toMatchObject({ trophies: 0, coins: 0, stats: { matches: 0 } });
  });

  it('forged results: no route pays, and a token naming a player must be signed', async () => {
    const a = await create();
    const result = { matchId: 'a'.repeat(32), playerId: a.playerId, mode: 'quick', format: 1, outcome: 'win', endedAt: Date.now() };
    for (const path of ['/player/result', '/player/applyResult', '/result', '/player/verify']) {
      expect((await api.http(path, { method: 'POST', headers: auth(a), body: JSON.stringify(result) })).status).toBe(404);
    }
    const m = await quickMatch(a, await create());
    const [payload, sig] = m.tb.token.split('.');
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    const swapped = Buffer.from(JSON.stringify({ ...claims, p: a.playerId })).toString('base64url');
    expect((await api.verify(`${swapped}.${sig}`, replay(m.seed))).status).toBe(403);
    expect(await me(a)).toMatchObject({ trophies: 0, coins: 0 });
  });

  it('nobody can play themselves for rewards, and anonymous opponents pay nothing', async () => {
    const a = await create();
    const [x, y] = [await api.ws(`/mm?ticket=${a.ticket}`), await api.ws(`/mm?ticket=${a.ticket}`)];
    for (const c of [x, y]) c.send({ t: 'join', pref: 'bo3', trophies: 0 });
    for (const c of [x, y]) expect((await c.next()).t).toBe('queued');
    await expect(y.next(400)).rejects.toThrow('timeout');
    // Friend rooms: the same player in both slots, then an anonymous guest.
    for (const guestAuth of [{ Authorization: `Bearer ${a.ticket}` }, {}]) {
      const host: any = await (await api.http('/friend', { method: 'POST', body: '{"fmt":1}', headers: { Authorization: `Bearer ${a.ticket}` } })).json();
      const guest: any = await (await api.http(`/friend/${host.room}/join`, { method: 'POST', headers: guestAuth as any })).json();
      const h = await api.room(host);
      const { seed } = await h.next();
      await api.room(guest);
      await api.verify(host.token, replay(seed));
      const v: any = await (await api.verify(guest.token, replay(seed))).json();
      expect(v.status).toBe('verified');
      expect(v.reward).toBeUndefined();
    }
    for (const c of [x, y]) c.ws.close();
    expect(await me(a)).toMatchObject({ trophies: 0, coins: 0, stats: { matches: 0 } });
  });
});

const record = async (p: Player, w = api): Promise<any> => ((await (await w.mf.dispatchFetch(`http://localhost/__stored?player=${p.playerId}`)).json()) as any).record;

describe('unrewarded matches are counted per account', () => {
  it('disputed, invalid, unconfirmed and withheld: counted once each, paying nothing', async () => {
    const [a, b] = [await create(), await create()];
    const disputed = await quickMatch(a, b);
    await api.verify(disputed.ta.token, replay(disputed.seed));
    for (let i = 0; i < 3; i++) await api.verify(disputed.tb.token, replay(disputed.seed, { variant: 4 }));
    const invalid = await quickMatch(a, b);
    for (const t of [invalid.ta, invalid.tb]) await api.verify(t.token, replay(invalid.seed + 1));
    const silent = await quickMatch(a, b); // b never uploads
    await api.verify(silent.ta.token, replay(silent.seed));
    const unplayed = await quickMatch(a, b); // nobody uploads: says nothing about either player
    expect(unplayed.seed).toBeTypeOf('number');
    await sleep(3_600); // rooms live 3 s here
    expect((await record(a)).counts).toEqual({ verified: 0, disputed: 1, invalid: 1, unconfirmed: 1, withheld: 0 });
    expect((await record(b)).counts).toEqual({ verified: 0, disputed: 1, invalid: 1, unconfirmed: 0, withheld: 1 });
    for (const p of [a, b]) expect(await me(p)).toMatchObject({ trophies: 0, coins: 0, stats: { matches: 0 } });
    // The player's own view doesn't include the record or any opponent.
    const view = await (await api.http('/player', { headers: auth(a) })).text();
    for (const s of ['counts', 'recent', b.playerId]) expect(view).not.toContain(s);
  }, 15_000);
});

describe('repeat opponents', () => {
  it('the 6th match in a day against the same player changes nothing for either; a new opponent still pays', async () => {
    const [a, b, c] = [await create(), await create(), await create()];
    for (let i = 0; i < 5; i++) expect((await win(a, b)).second.reward.trophiesDelta).toBe(18);
    const before = [await me(a), await me(b)];
    const sixth = await win(a, b);
    expect(sixth.second).toMatchObject({ status: 'verified', winner: 1, reward: { error: 'REPEAT_OPPONENT' } });
    const swapped = await win(b, a); // changing sides doesn't help
    expect(swapped.second.reward).toEqual({ error: 'REPEAT_OPPONENT' });
    expect([await me(a), await me(b)]).toEqual(before);
    expect(await record(a)).toMatchObject({ limited: 2, counts: { verified: 7 } });
    expect((await win(a, c)).second.reward.trophiesDelta).toBe(18);
  }, 20_000);
});

describe('payout switch', () => {
  it('is off by default: matches verify and are counted, nobody is paid, not even after switching on', async () => {
    const persist = await mkdtemp(join(tmpdir(), 'thumb-war-off-'));
    const opts = { persist, entry: '../test/entry.crashy.ts' };
    let one = await startWorker(opts);
    try {
      let w = new Api(one);
      const [a, b] = [await create(w), await create(w)];
      const m = await win(a, b, w);
      expect(m.second).toMatchObject({ status: 'verified', winner: 1, reward: { error: 'PAYOUTS_OFF' } });
      await one.dispose();
      one = await startWorker({ ...opts, vars: { PAYOUTS: 'on' } });
      w = new Api(one);
      await (await w.verify(m.ta.token, m.r)).text();
      expect(await me(a, w)).toMatchObject({ trophies: 0, coins: 0, stats: { matches: 0 } });
      expect((await record(a, w)).counts.verified).toBe(1);
      expect((await win(a, b, w)).second.reward.trophiesDelta).toBe(18); // new matches do pay
    } finally {
      await one.dispose();
      await rm(persist, { recursive: true, force: true });
    }
  }, 30_000);

  it('a report left over from when payouts were off stays unpaid after switching on', async () => {
    const persist = await mkdtemp(join(tmpdir(), 'thumb-war-late-'));
    const opts = { persist, entry: '../test/entry.crashy.ts' };
    let one = await startWorker(opts);
    try {
      let w = new Api(one);
      const [a, b] = [await create(w), await create(w)];
      await w.mf.dispatchFetch(`http://localhost/__fault?player=${a.playerId}&when=before&n=1000`).then((r) => r.text());
      const m = await win(a, b, w);
      expect(m.second.reward).toEqual({ pending: true });
      await one.dispose();
      one = await startWorker({ ...opts, vars: { PAYOUTS: 'on' } });
      w = new Api(one);
      expect(((await (await w.verify(m.ta.token, m.r)).json()) as any).reward).toEqual({ error: 'PAYOUTS_OFF' });
      expect(await me(a, w)).toMatchObject({ trophies: 0, coins: 0 });
    } finally {
      await one.dispose();
      await rm(persist, { recursive: true, force: true });
    }
  }, 30_000);

  it('switching off stops debts that are still being retried', async () => {
    const persist = await mkdtemp(join(tmpdir(), 'thumb-war-kill-'));
    const opts = { persist, entry: '../test/entry.crashy.ts', limits: 'limits.fast.ts' };
    let one = await startWorker({ ...opts, vars: { PAYOUTS: 'on' } });
    try {
      let w = new Api(one);
      const [a, b] = [await create(w), await create(w)];
      await w.mf.dispatchFetch(`http://localhost/__fault?player=${b.playerId}&when=before&n=1000`).then((r) => r.text());
      const m = await win(a, b, w);
      await one.dispose();
      one = await startWorker(opts);
      w = new Api(one);
      await (await w.verify(m.tb.token, m.r)).text();
      expect(await me(b, w)).toMatchObject({ coins: 0, stats: { matches: 0 } });
      expect((await record(b, w)).counts.verified).toBe(1);
    } finally {
      await one.dispose();
      await rm(persist, { recursive: true, force: true });
    }
  }, 30_000);
});

describe('payout failures', () => {
  const fault = (p: Player, when: 'before' | 'after', n: number, w = api) =>
    w.mf.dispatchFetch(`http://localhost/__fault?player=${p.playerId}&when=${when}&n=${n}`).then((r) => r.text());

  it('second player\'s payout fails: the first is paid, the second is retried and paid exactly once', async () => {
    const [a, b] = [await create(), await create()];
    await fault(b, 'before', 2);
    const m = await win(a, b);
    expect(m.second.reward).toMatchObject({ trophiesDelta: 18 });
    expect((await me(b)).coins).toBe(0);
    await sleep(1_500); // retries at 0.3 s and 0.6 s
    expect(await me(a)).toMatchObject({ coins: 150, stats: { matches: 1 } });
    expect(await me(b)).toMatchObject({ coins: 8, stats: { matches: 1 } });
  });

  it('paid but the answer was lost: the retry does not pay again', async () => {
    const [a, b] = [await create(), await create()];
    await fault(a, 'after', 1);
    const m = await win(a, b);
    expect(m.second.reward).toEqual({ pending: true });
    expect((await me(a)).coins).toBe(150);
    await sleep(800);
    expect(await me(a)).toMatchObject({ trophies: 18, coins: 150, stats: { matches: 1 } });
    expect(((await (await api.verify(m.ta.token, m.r)).json()) as any).reward).toMatchObject({ trophiesDelta: 18, coinsDelta: 150 });
  });

  it('an unpaid match whose answer was lost is still counted once', async () => {
    const [a, b] = [await create(), await create()];
    await fault(a, 'after', 1);
    const m = await quickMatch(a, b);
    await api.verify(m.ta.token, replay(m.seed));
    await api.verify(m.tb.token, replay(m.seed, { variant: 4 }));
    await sleep(800);
    for (const p of [a, b]) expect((await record(p)).counts.disputed).toBe(1);
  });

  it('server dies between the two payouts: after a restart the second player is still paid, once', async () => {
    const persist = await mkdtemp(join(tmpdir(), 'thumb-war-pay-'));
    const opts = { persist, entry: '../test/entry.crashy.ts', limits: 'limits.fast.ts', economy: 'economy.rich.ts', vars: { PAYOUTS: 'on' } };
    let one = await startWorker(opts);
    try {
      let w = new Api(one);
      const [a, b] = [await create(w), await create(w)];
      await fault(b, 'before', 1_000, w);
      const m = await win(a, b, w);
      expect(m.second.reward).toMatchObject({ coinsDelta: 150 });
      await one.dispose();
      one = await startWorker(opts); // faults live in memory, so they are gone
      w = new Api(one);
      expect((await me(a, w)).coins).toBe(150);
      let coins = 0;
      for (let i = 0; i < 40 && coins === 0; i++) {
        await sleep(200);
        // Any request to the room wakes it; its overdue alarm does the same on its own.
        coins = (await me(b, w)).coins;
      }
      expect(coins).toBe(8);
      await (await w.verify(m.ta.token, m.r)).text();
      expect(await me(a, w)).toMatchObject({ trophies: 18, coins: 150, stats: { matches: 1 } });
      expect((await me(b, w)).stats.matches).toBe(1);
    } finally {
      await one.dispose();
      await rm(persist, { recursive: true, force: true });
    }
  }, 40_000);
});

describe('shop', () => {
  it('concurrent purchases: one id buys once, and two different items can\'t both spend the same coins', async () => {
    const [a, b] = [await create(), await create()];
    await win(a, b); // 150 coins
    const buy = (purchaseId: string, itemId: string, expectedPrice = 100) => op(a, 'purchase', { purchaseId, itemId, expectedPrice });
    const same = await Promise.all(Array.from({ length: 8 }, () => buy('purchase-0001', 'wrap-01')));
    expect(same.map((r) => r.status)).toEqual(new Array(8).fill(200));
    expect(same.filter((r) => !r.body.duplicate)).toHaveLength(1);
    expect(await me(a)).toMatchObject({ coins: 50, inventory: { cosmetics: ['wrap-01'] } });

    const [c, d] = [await create(), await create()];
    await win(c, d);
    const race = await Promise.all([
      op(c, 'purchase', { purchaseId: 'purchase-000a', itemId: 'wrap-01', expectedPrice: 100 }),
      op(c, 'purchase', { purchaseId: 'purchase-000b', itemId: 'nail-01', expectedPrice: 100 }),
    ]);
    expect(race.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await me(c)).toMatchObject({ coins: 50 });
    expect((await op(c, 'purchase', { purchaseId: 'purchase-000c', itemId: 'nail-02', expectedPrice: 1 })).body.error).toBe('PRICE_CHANGED');
  });
});

describe('backup', () => {
  const importCode = (code: unknown, secret: string) =>
    api.http('/player/import', { method: 'POST', body: JSON.stringify({ code, newDeviceSecretHash: hashDeviceSecret(secret) }) });

  it('moves the account to a new device once; the old device and the used code stop working', async () => {
    const p = await create();
    const { code } = (await op(p, 'backup')).body.receipt;
    secrets.push(code, parseBackupCode(code)!.key);
    const moved = { ...p, deviceSecret: 'new-device-secret-000000000000000000' };
    const r = await importCode(code, moved.deviceSecret);
    expect(r.status).toBe(200);
    expect(((await r.json()) as any).playerId).toBe(p.playerId);
    expect((await me(moved)).playerId).toBe(p.playerId);
    expect((await api.http('/player', { headers: auth(p) })).status).toBe(401);
    expect((await importCode(code, 'x'.repeat(32))).status).toBe(403);
  });

  it('locks after 5 wrong codes, even for the right one, across a flood from many addresses', async () => {
    const p = await create();
    const { code } = (await op(p, 'backup')).body.receipt;
    const wrong = formatBackupCode(p.playerId, new Uint8Array(10));
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await importCode(wrong, 'x'.repeat(32))).status);
    expect(codes).toEqual([403, 403, 403, 403, 403, 429]);
    const right = await importCode(code, 'x'.repeat(32));
    expect([right.status, ((await right.json()) as any).error]).toEqual([429, 'BACKUP_LOCKED']);
    expect((await me(p)).playerId).toBe(p.playerId); // the owner is not locked out
    expect((await importCode('TW1-nonsense', 'x'.repeat(32))).status).toBe(400);
    expect((await importCode(formatBackupCode(`P${'1'.repeat(16)}`, new Uint8Array(10)), 'x'.repeat(32))).status).toBe(403);
  });

  it('import attempts are limited per address', async () => {
    const ip = freshIp();
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await api.http('/player/import', { method: 'POST', body: '{"code":"x"}', ip })).status);
    expect(codes).toEqual([400, 400, 400, 400, 400, 429]);
  });
});

describe('account deletion', () => {
  const erase = (p: { playerId: string; deviceSecret: string }, w = api) => w.http('/player', { method: 'DELETE', headers: auth(p) });
  const stored = async (p: Player, w = api) => (await w.mf.dispatchFetch(`http://localhost/__stored?player=${p.playerId}`)).text();

  it('needs the right secret; then profile, login and backup code are gone and nothing is stored', async () => {
    const [p, q] = [await create(), await create()];
    const { code } = (await op(p, 'backup')).body.receipt;
    secrets.push(code);
    expect((await erase({ ...p, deviceSecret: q.deviceSecret })).status).toBe(401);
    expect((await api.http('/player', { method: 'DELETE' })).status).toBe(401);
    expect((await me(p)).playerId).toBe(p.playerId);

    const res = await erase(p);
    expect([res.status, await res.json()]).toEqual([200, { deleted: true }]);
    expect(await stored(p)).toBe('');
    expect((await api.http('/player', { headers: auth(p) })).status).toBe(401);
    const back = await api.http('/player/import', { method: 'POST', body: JSON.stringify({ code, newDeviceSecretHash: hashDeviceSecret('y'.repeat(32)) }) });
    expect([back.status, await back.json()]).toEqual([403, { error: 'BACKUP_MISMATCH' }]);
    expect((await erase(p)).status).toBe(401); // repeating it is harmless
    expect(await stored(p)).toBe('');
    expect((await me(q)).playerId).toBe(q.playerId);
  });

  it('with a payout pending: the retry does not bring the account back, and the opponent is still paid', async () => {
    const [a, b] = [await create(), await create()];
    await api.mf.dispatchFetch(`http://localhost/__fault?player=${a.playerId}&when=before&n=1`).then((r) => r.text());
    const m = await win(a, b);
    expect(m.second.reward).toEqual({ pending: true });
    expect((await erase(a)).status).toBe(200);
    await sleep(900); // the retry at 0.3 s finds nobody
    expect(((await (await api.verify(m.ta.token, m.r)).json()) as any).reward).toEqual({ error: 'NO_PROFILE' });
    expect(await stored(a)).toBe('');
    expect((await me(b)).coins).toBe(8);
  });

  it('deleted mid-match, or while purchases are in flight: nothing recreates it', async () => {
    const [a, b] = [await create(), await create()];
    const m = await quickMatch(a, b);
    await erase(a);
    for (const t of [m.ta, m.tb]) await (await api.verify(t.token, replay(m.seed))).text();
    expect(await stored(a)).toBe('');
    expect((await me(b)).coins).toBe(8);

    const c = await create();
    const flag = (i: number) => op(c, 'flag', { key: `f${i}`, value: 1 });
    const results = await Promise.all([flag(1), flag(2), erase(c), flag(3), flag(4), flag(5)]);
    for (const r of results) expect([200, 401]).toContain(r.status);
    expect(await stored(c)).toBe('');
  });
});

describe('start-up and logs', () => {
  it('a broken economy table stops the Worker from serving anything', async () => {
    let served = false;
    try {
      const w = await startWorker({ economy: 'economy.broken.ts' });
      served = (await w.dispatchFetch('http://localhost/health')).ok;
      await w.dispose();
    } catch {
      /* refused to start: what we want */
    }
    expect(served).toBe(false);
  }, 30_000);

  it('no secret, backup code or player id was logged by anything above', async () => {
    await sleep(100);
    const all = logs.join('\n');
    expect(all).toContain('payout: Error'); // the capture works
    for (const s of secrets) expect(all).not.toContain(s);
  });
});
