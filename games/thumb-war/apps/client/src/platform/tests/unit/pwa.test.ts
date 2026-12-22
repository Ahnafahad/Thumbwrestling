import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InstallPrompt, isIos } from '../../pwa/install';
import { SwCore, type PrecacheEntry } from '../../pwa/swCore';
import { UpdateManager, type Container, type UpdateState } from '../../pwa/updates';
import { precacheList, shouldPrecache } from '../../pwa/vitePlugin';

const SCOPE = 'https://game.test/play/';
const rev = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);

/** The parts of the Cache API that the worker uses. */
class FakeCaches {
  store = new Map<string, Map<string, Response>>();
  async open(name: string) {
    if (!this.store.has(name)) this.store.set(name, new Map());
    const m = this.store.get(name)!;
    const url = (k: string | Request) => (typeof k === 'string' ? k : k.url);
    return {
      put: async (k: string | Request, r: Response) => void m.set(url(k), r),
      match: async (k: string | Request) => m.get(url(k))?.clone(),
      delete: async (k: string | Request) => m.delete(url(k)),
      keys: async () => [...m.keys()].map((u) => new Request(u)),
    };
  }
  async match(k: string | Request, o?: { ignoreSearch?: boolean }) {
    const norm = (u: string) => (o?.ignoreSearch ? u.split('?')[0] : u);
    for (const m of this.store.values()) for (const [u, r] of m) if (norm(u) === norm(typeof k === 'string' ? k : k.url)) return r.clone();
    return undefined;
  }
  async keys() { return [...this.store.keys()]; }
  async delete(n: string) { return this.store.delete(n); }
}

const site: Record<string, string> = {};
let caches: FakeCaches;
let fetched: string[];
let online: boolean;
const net = vi.fn(async (input: string | Request) => {
  const url = typeof input === 'string' ? input : input.url;
  if (!online) throw new TypeError('offline');
  const path = url.slice(SCOPE.length).split('?')[0];
  fetched.push(path);
  const res = path in site ? new Response(site[path], { headers: { 'content-type': 'text/plain' } }) : new Response('nope', { status: 404 });
  Object.defineProperty(res, 'type', { value: 'basic' });
  res.clone = () => new Response(site[path]);
  return res;
});
const build = (files: Record<string, string>, version: string) => {
  Object.assign(site, files);
  const entries: PrecacheEntry[] = Object.entries(files).map(([url, body]) => ({ url: url || './', rev: rev(body) }));
  return new SwCore({ caches: caches as unknown as CacheStorage, fetch: net as unknown as typeof fetch, scope: SCOPE, digest: async (b) => createHash('sha256').update(new Uint8Array(b)).digest('hex').slice(0, 16) }, version, entries);
};
const req = (path: string, mode = 'cors', init: RequestInit = {}) => {
  const r = new Request(SCOPE + path, init);
  Object.defineProperty(r, 'mode', { value: mode });
  return r;
};
const text = async (r: Promise<Response> | null) => (await r!).text();

beforeEach(() => {
  for (const k of Object.keys(site)) delete site[k];
  caches = new FakeCaches();
  fetched = [];
  online = true;
});

describe('SwCore', () => {
  it('serves the installed version offline, with any query string', async () => {
    const sw = build({ '': 'html1', 'assets/index-a.js': 'js1', 'icon.svg': 'i' }, '1');
    await sw.install();
    online = false;
    expect(await text(sw.handle(req('?seed=3', 'navigate')))).toBe('html1');
    expect(await text(sw.handle(req('index.html', 'navigate')))).toBe('html1');
    expect(await text(sw.handle(req('assets/index-a.js')))).toBe('js1');
  });
  it('reuses unchanged files when updating', async () => {
    await build({ '': 'html1', 'assets/three-x.js': 'three', 'icon.svg': 'i' }, '1').install();
    fetched = [];
    await build({ '': 'html2', 'assets/three-x.js': 'three', 'icon.svg': 'i' }, '2').install();
    expect(fetched).toEqual(['']);
  });
  it('keeps serving the old build until the new worker takes over', async () => {
    const v1 = build({ '': 'html1' }, '1');
    await v1.install();
    await build({ '': 'html2' }, '2').install();
    expect(await text(v1.handle(req('', 'navigate')))).toBe('html1');
  });
  it('fails the install on a missing or wrong file (half-finished deploy, captive portal)', async () => {
    const missing = build({ '': 'h', 'assets/a-1.js': 'a' }, '1');
    delete site['assets/a-1.js'];
    await expect(missing.install()).rejects.toThrow('404');
    const wrong = build({ '': 'h', 'assets/b-1.js': 'b' }, '2');
    site['assets/b-1.js'] = '<html>login</html>';
    await expect(wrong.install()).rejects.toThrow('does not match');
  });
  it('keeps one previous version so an old tab can still load its lazy files', async () => {
    for (const v of ['1', '2', '3']) {
      const sw = build({ '': `html${v}`, [`assets/lazy-${v}.js`]: `lazy${v}` }, v);
      await sw.install();
      await sw.activate();
      if (v === '3') {
        expect(await caches.keys()).toEqual(['thumbwar-v-2', 'thumbwar-v-3']);
        online = false;
        expect(await text(sw.handle(req('assets/lazy-2.js')))).toBe('lazy2');
      }
    }
  });
  it('caches lazy hashed assets on first use, but not errors', async () => {
    const sw = build({ '': 'h' }, '1');
    await sw.install();
    site['a/lazy/hat.123.glb'] = 'hat';
    expect(await text(sw.handle(req('a/lazy/hat.123.glb')))).toBe('hat');
    expect((await sw.handle(req('a/lazy/none.glb'))!).status).toBe(404);
    online = false;
    expect(await text(sw.handle(req('a/lazy/hat.123.glb')))).toBe('hat');
    await expect(sw.handle(req('a/lazy/none.glb'))).rejects.toThrow();
  });
  it('stays out of the way of everything else', async () => {
    const sw = build({ '': 'h' }, '1');
    expect(sw.handle(req('api/result', 'cors', { method: 'POST' }))).toBeNull();
    expect(sw.handle(req('api/me'))).toBeNull();
    expect(sw.handle(new Request('https://other.test/a.js'))).toBeNull();
    expect(sw.handle(req('a/x.mp3', 'cors', { headers: { range: 'bytes=0-' } }))).toBeNull();
  });
});

describe('precache list', () => {
  it('leaves out what offline play does not need', () => {
    expect(['index.html', 'a/hand.12.glb', 'a/bell.12.webm'].every((f) => shouldPrecache(f))).toBe(true);
    expect(['sw.js', 'x.map', 'f.woff', 'a/lazy/hat.1.glb', 'a/bell.12.fallback.mp3', '_headers'].some((f) => shouldPrecache(f))).toBe(false);
    expect(shouldPrecache('assets/basis_transcoder-x.wasm', false)).toBe(false);
    expect(shouldPrecache('assets/basis_transcoder-x.wasm', true)).toBe(true);
  });
  it('version follows content', () => {
    const f = (s: string) => [{ file: 'index.html', bytes: Buffer.from(s) }];
    expect(precacheList(f('a')).version).toBe(precacheList(f('a')).version);
    expect(precacheList(f('a')).version).not.toBe(precacheList(f('b')).version);
    expect(precacheList(f('a')).entries[0].url).toBe('./');
  });
});

describe('UpdateManager', () => {
  class W extends EventTarget {
    state: ServiceWorkerState = 'installing';
    postMessage = vi.fn();
    to(s: ServiceWorkerState) { this.state = s; this.dispatchEvent(new Event('statechange')); }
  }
  const setup = (o: { controlled?: boolean; waiting?: boolean; booting?: boolean } = {}) => {
    const reg = Object.assign(new EventTarget(), { waiting: (o.waiting ? new W() : null) as W | null, installing: null as W | null, update: vi.fn(async () => {}) });
    const container = Object.assign(new EventTarget(), { controller: o.controlled === false ? null : {}, register: vi.fn(async () => reg) });
    const env = { safe: true, booting: !!o.booting, guard: false, t: 1e9, states: [] as UpdateState[], reload: vi.fn() };
    const m = new UpdateManager({
      container: container as unknown as Container, url: 'sw.js', isSafe: () => env.safe, isBooting: () => env.booting, reload: env.reload,
      onState: (s) => env.states.push(s), bootGuard: { get: () => env.guard, set: (v) => { env.guard = v; } }, now: () => env.t,
    });
    const publish = () => {
      const w = new W();
      reg.installing = w;
      reg.dispatchEvent(new Event('updatefound'));
      reg.installing = null; reg.waiting = w;
      w.to('installed');
      return w;
    };
    return { m, env, reg, publish, takeover: () => container.dispatchEvent(new Event('controllerchange')) };
  };

  it('first install: no notice, no reload', async () => {
    const { m, env, publish, takeover } = setup({ controlled: false });
    await m.start();
    publish(); takeover();
    expect(env.states).toEqual([]);
    expect(env.reload).not.toHaveBeenCalled();
  });
  it('waits for the player, then swaps and reloads', async () => {
    const { m, env, publish, takeover } = setup();
    await m.start();
    const w = publish();
    expect(m.state).toBe('ready');
    expect(w.postMessage).not.toHaveBeenCalled();
    expect(m.apply()).toBe(true);
    expect(w.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    takeover();
    expect(env.reload).toHaveBeenCalledTimes(1);
  });
  it('refuses during a match', async () => {
    const { m, env, publish } = setup();
    await m.start();
    const w = publish();
    env.safe = false;
    expect(m.apply()).toBe(false);
    expect(w.postMessage).not.toHaveBeenCalled();
  });
  it('another tab swaps mid-match: no reload until the player asks at a safe moment', async () => {
    const { m, env, publish, takeover } = setup();
    await m.start();
    publish();
    env.safe = false;
    takeover();
    expect(env.reload).not.toHaveBeenCalled();
    env.safe = true;
    expect(m.apply()).toBe(true);
    expect(env.reload).toHaveBeenCalledTimes(1);
  });
  it('a match started between the tap and the takeover is not interrupted', async () => {
    const { m, env, publish, takeover } = setup();
    await m.start();
    publish(); m.apply();
    env.safe = false;
    takeover();
    expect(env.reload).not.toHaveBeenCalled();
    expect(m.state).toBe('ready');
  });
  it('applies a waiting update during boot, once', async () => {
    const a = setup({ waiting: true, booting: true });
    await a.m.start();
    expect(a.reg.waiting!.postMessage).toHaveBeenCalled();
    const b = setup({ waiting: true, booting: true });
    b.env.guard = true; // it already tried in this session
    await b.m.start();
    expect(b.reg.waiting!.postMessage).not.toHaveBeenCalled();
    expect(b.m.state).toBe('ready');
  });
  it('limits checks and never checks during a match', async () => {
    const { m, env, reg } = setup();
    await m.start();
    m.check();
    expect(reg.update).not.toHaveBeenCalled();
    env.t += 31 * 60_000;
    env.safe = false; m.check();
    expect(reg.update).not.toHaveBeenCalled();
    env.safe = true; m.check(); m.check();
    expect(reg.update).toHaveBeenCalledTimes(1);
  });
});

describe('InstallPrompt', () => {
  const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  const env = (o = {}) => ({ installed: false, ios: false, userAgent: 'x', store: store(), now: () => 1e12, onChange: vi.fn(), ...o });
  const bip = (outcome: string) => Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(async () => {}), userChoice: Promise.resolve({ outcome }) });

  it('holds the browser prompt back until a bout is done, then uses it once', async () => {
    const t = new EventTarget();
    const p = new InstallPrompt(env(), t);
    const e = bip('accepted');
    t.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(p.offer).toBeNull();
    p.boutFinished();
    expect(p.offer).toBe('prompt');
    expect(await p.prompt()).toBe(true);
    expect(p.offer).toBeNull();
    expect(await p.prompt()).toBe(false);
  });
  it('remembers "Not now" for 30 days', () => {
    const e = env({ ios: true });
    new InstallPrompt(e, new EventTarget()).boutFinished();
    const p = new InstallPrompt(e, new EventTarget());
    expect(p.offer).toBe('ios');
    p.snooze();
    expect(new InstallPrompt(e, new EventTarget()).offer).toBeNull();
    expect(new InstallPrompt({ ...e, now: () => 1e12 + 31 * 864e5 }, new EventTarget()).offer).toBe('ios');
  });
  it('offers nothing when installed, in in-app browsers, or without support', () => {
    for (const o of [{ ios: true, installed: true }, { ios: true, userAgent: 'iPhone Instagram 300' }, {}]) {
      const p = new InstallPrompt(env(o), new EventTarget());
      p.boutFinished();
      expect(p.offer).toBeNull();
    }
  });
  it('recognises iPadOS, which claims to be a Mac', () => {
    expect(isIos({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', maxTouchPoints: 5 })).toBe(true);
    expect(isIos({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', maxTouchPoints: 0 })).toBe(false);
  });
});
