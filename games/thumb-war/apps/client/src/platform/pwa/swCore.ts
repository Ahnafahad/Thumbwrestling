// Service worker logic, separate from the worker's event wiring so it can be unit tested.
//
// Each build has its own cache, filled completely before the worker counts as installed, so a page
// always sees one consistent version. A new worker WAITS until the page tells it to take over (see
// updates.ts). The previous version's cache is kept for one more generation: a second tab may
// still be in a match on the old build and must be able to load the old build's lazy files.

export type PrecacheEntry = { url: string; rev: string };
export type SwEnv = { caches: CacheStorage; fetch: typeof fetch; scope: string; digest(b: ArrayBuffer): Promise<string> };

export const CACHE_PREFIX = 'thumbwar-';
const RUNTIME = 'thumbwar-runtime';
const RUNTIME_MAX = 60;
const PARALLEL = 6;

export const isHtml = (url: string): boolean => url === './' || /\.html$/.test(url);

export class SwCore {
  readonly cacheName: string;
  private keys: Map<string, string>;
  private root: string;

  constructor(private env: SwEnv, readonly version: string, private entries: PrecacheEntry[]) {
    this.cacheName = `${CACHE_PREFIX}v-${version}`;
    this.root = new URL('./', env.scope).href;
    this.keys = new Map(entries.map((e) => [new URL(e.url, env.scope).href, this.key(e)]));
  }

  private key(e: PrecacheEntry): string {
    const u = new URL(e.url, this.env.scope);
    u.searchParams.set('__rev', e.rev);
    return u.href;
  }

  /** Downloads everything that is new. Unchanged files are copied from older caches. All or nothing. */
  async install(): Promise<void> {
    const cache = await this.env.caches.open(this.cacheName);
    const queue = [...this.entries];
    const work = async () => {
      for (let e = queue.shift(); e; e = queue.shift()) {
        const key = this.key(e);
        const have = await this.env.caches.match(key);
        await cache.put(key, have ?? (await this.download(e)));
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, work));
  }

  private async download(e: PrecacheEntry): Promise<Response> {
    const url = new URL(e.url, this.env.scope).href;
    const res = await this.env.fetch(url, { cache: 'reload', credentials: 'same-origin' });
    if (!res.ok) throw new Error(`precache ${url}: HTTP ${res.status}`);
    const body = await res.arrayBuffer();
    // Catches half-finished deploys and captive portals that answer 200 with their own page. HTML is
    // exempt because hosts may inject into it.
    if (!isHtml(e.url) && (await this.env.digest(body)) !== e.rev) throw new Error(`precache ${url}: content does not match this build`);
    // Rebuilt, because browsers refuse a redirected response for a navigation.
    const type = res.headers.get('content-type');
    return new Response(body, { status: 200, headers: type ? { 'content-type': type } : {} });
  }

  /** Keeps this version, the one before it, and the runtime cache. */
  async activate(): Promise<void> {
    const versions = (await this.env.caches.keys()).filter((k) => k.startsWith(`${CACHE_PREFIX}v-`) && k !== this.cacheName);
    for (const old of versions.slice(0, -1)) await this.env.caches.delete(old);
  }

  /** null = not ours: the browser handles the request normally (APIs, other origins, uploads). */
  handle(req: Request): Promise<Response> | null {
    if (req.method !== 'GET' || req.headers.has('range')) return null;
    const url = new URL(req.url);
    if (!url.href.startsWith(this.root)) return null;
    if (req.mode === 'navigate') return this.navigate(req, url);
    url.search = url.hash = '';
    const key = this.keys.get(url.href);
    if (key) return this.precached(key, req);
    if (/^(assets|a)\//.test(url.href.slice(this.root.length))) return this.hashed(req);
    return null;
  }

  private async navigate(req: Request, url: URL): Promise<Response> {
    const path = url.href.slice(0, url.href.length - url.search.length - url.hash.length);
    if (path === this.root || path === `${this.root}index.html`) {
      const shell = this.keys.get(this.root);
      const hit = shell && (await this.env.caches.match(shell));
      return hit || this.env.fetch(req);
    }
    try {
      return await this.env.fetch(req);
    } catch {
      return Response.redirect(this.root, 302); // offline on some other path: open the game itself
    }
  }

  private async precached(key: string, req: Request): Promise<Response> {
    const cache = await this.env.caches.open(this.cacheName);
    return (await cache.match(key)) ?? this.env.fetch(req);
  }

  /** Content-hashed files outside this version's precache: lazy assets, or an old tab's chunks. */
  private async hashed(req: Request): Promise<Response> {
    const hit = await this.env.caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await this.env.fetch(req);
    if (res.status === 200 && res.type === 'basic') {
      const copy = res.clone();
      try {
        const cache = await this.env.caches.open(RUNTIME);
        await cache.put(req, copy);
        const keys = await cache.keys();
        for (const k of keys.slice(0, Math.max(0, keys.length - RUNTIME_MAX))) await cache.delete(k);
      } catch { /* storage full: the response itself is still good */ }
    }
    return res;
  }
}
