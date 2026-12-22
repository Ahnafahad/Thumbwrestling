import { Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { AssetError, fetchBytes, type FetchOptions } from '../../assets/fetchBytes';
import { AssetLoader, type ModelAsset } from '../../assets/loader';
import type { AssetManifest } from '../../assets/manifest';

const noSleep = async () => {};
const body = (n: number, chunks = 2) => new ReadableStream<Uint8Array>({
  start(c) { for (let i = 0; i < chunks; i++) c.enqueue(new Uint8Array(n / chunks)); c.close(); },
});
const ok = (n: number) => new Response(body(n));
const fetcher = (...steps: (() => Response | Promise<Response>)[]) => vi.fn(async () => (steps.length > 1 ? steps.shift()! : steps[0])()) as unknown as typeof fetch;
const opts = (f: typeof fetch, o: Partial<FetchOptions> = {}): FetchOptions => ({ bytes: 100, fetch: f, sleep: noSleep, ...o });

describe('fetchBytes', () => {
  it('reports byte progress', async () => {
    const seen: number[] = [];
    expect((await fetchBytes('u', opts(fetcher(() => ok(100)), { onBytes: (n) => seen.push(n) }))).byteLength).toBe(100);
    expect(seen).toEqual([50, 100]);
  });
  it('retries dropped connections, 5xx and truncated files', async () => {
    const f = fetcher(() => { throw new TypeError('network'); }, () => new Response('', { status: 503 }), () => ok(60), () => ok(100));
    await expect(fetchBytes('u', opts(f))).resolves.toBeInstanceOf(ArrayBuffer);
    expect(f).toHaveBeenCalledTimes(4);
  });
  it('gives up after the last attempt', async () => {
    const f = fetcher(() => new Response('', { status: 500 }));
    await expect(fetchBytes('u', opts(f, { attempts: 3 }))).rejects.toThrow('HTTP 500');
    expect(f).toHaveBeenCalledTimes(3);
  });
  it('does not retry a 404', async () => {
    const f = fetcher(() => new Response('', { status: 404 }));
    await expect(fetchBytes('u', opts(f))).rejects.toBeInstanceOf(AssetError);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('restarts a stalled download', async () => {
    let n = 0;
    const f = vi.fn((_u: string, init: RequestInit) => (n++ ? Promise.resolve(ok(100)) : new Promise((_, no) => init.signal!.addEventListener('abort', () => no(new DOMException('x', 'AbortError')))))) as unknown as typeof fetch;
    await expect(fetchBytes('u', opts(f, { stallMs: 10 }))).resolves.toBeInstanceOf(ArrayBuffer);
  });
  it('stops at once when cancelled', async () => {
    const c = new AbortController();
    const f = fetcher(() => { c.abort(); throw new TypeError('x'); });
    await expect(fetchBytes('u', opts(f, { signal: c.signal }))).rejects.toMatchObject({ name: 'AbortError' });
    expect(f).toHaveBeenCalledTimes(1);
  });
});

const M = {
  version: 1,
  assets: {
    hand: { kind: 'model', url: 'a/h.glb', bytes: 100, load: 'boot', license: 'x', triangles: 1, clips: [], gpuBytes: 1, needsKtx2: false },
    tex: { kind: 'texture', url: 'a/t.webp', bytes: 300, load: 'boot', license: 'x', format: 'webp', width: 1, height: 1, colorSpace: 'srgb', gpuBytes: 1 },
    bell: { kind: 'audio', url: 'a/b.webm', bytes: 100, load: 'core', license: 'x', seconds: 1, channels: 1, fallback: { url: 'a/b.fallback.mp3', bytes: 200 } },
  },
} as const satisfies AssetManifest;
const size = (u: string) => ({ glb: 100, webp: 300, webm: 100, mp3: 200 })[u.split('.').pop()!]!;

function setup(fetchImpl?: typeof fetch, opus = true) {
  const disposed: string[] = [];
  const f = fetchImpl ?? (vi.fn(async (u: string) => ok(size(u))) as unknown as typeof fetch);
  const model = vi.fn(async () => ({ dispose: () => disposed.push('hand') }) as unknown as ModelAsset);
  const l = new AssetLoader(M, {
    model,
    texture: async () => { const t = new Texture(); t.addEventListener('dispose', () => disposed.push('tex')); return t; },
  }, { base: 'https://g.test/', canPlayOpus: () => opus, net: { fetch: f, sleep: noSleep } });
  return { l, f, model, disposed };
}

describe('AssetLoader', () => {
  it('shares one download and disposes on the last release', async () => {
    const { l, f, disposed } = setup();
    const [a, b] = await Promise.all([l.model('hand'), l.model('hand')]);
    expect(a.value).toBe(b.value);
    expect(f).toHaveBeenCalledTimes(1);
    a.release(); a.release(); // releasing twice counts once
    expect(disposed).toEqual([]);
    b.release();
    expect(disposed).toEqual(['hand']);
    expect(l.stats()).toEqual([]);
  });
  it('can load again after a failure', async () => {
    let bad = true;
    const { l } = setup(vi.fn(async (u: string) => (bad ? new Response('', { status: 404 }) : ok(size(u)))) as unknown as typeof fetch);
    await expect(l.model('hand')).rejects.toThrow('404');
    expect(l.stats()).toEqual([]);
    bad = false;
    await expect(l.model('hand')).resolves.toBeTruthy();
  });
  it('cancelling one waiter leaves the other alone; cancelling all aborts the download', async () => {
    let signal!: AbortSignal;
    let go!: () => void;
    const { l } = setup(vi.fn((u: string, i: RequestInit) => { signal = i.signal!; return new Promise<Response>((r, no) => { go = () => r(ok(size(u))); signal.addEventListener('abort', () => no(new DOMException('', 'AbortError'))); }); }) as unknown as typeof fetch);
    const c1 = new AbortController(), c2 = new AbortController();
    const p1 = l.model('hand', { signal: c1.signal });
    const p2 = l.model('hand');
    c1.abort();
    await expect(p1).rejects.toMatchObject({ name: 'AbortError' });
    expect(signal.aborted).toBe(false);
    go();
    (await p2).release();
    const p3 = l.model('hand', { signal: c2.signal });
    c2.abort();
    await expect(p3).rejects.toMatchObject({ name: 'AbortError' });
    expect(signal.aborted).toBe(true);
  });
  it('disposes an asset nobody waits for any more', async () => {
    const { l, model, disposed } = setup();
    let done!: (m: ModelAsset) => void;
    model.mockImplementation(() => new Promise((r) => { done = r; }));
    const c = new AbortController();
    const p = l.model('hand', { signal: c.signal });
    await vi.waitFor(() => expect(model).toHaveBeenCalled());
    c.abort();
    await expect(p).rejects.toThrow();
    done({ dispose: () => disposed.push('late') } as unknown as ModelAsset);
    await vi.waitFor(() => expect(disposed).toEqual(['late']));
  });
  it('phase(): one combined progress that ends at 100%', async () => {
    const { l, disposed } = setup();
    const seen: number[] = [];
    const lease = await l.phase('boot', { onProgress: (p) => { expect(p.total).toBe(400); seen.push(p.loaded); } });
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen.at(-1)).toBe(400);
    lease.release();
    expect(disposed.sort()).toEqual(['hand', 'tex']);
  });
  it('phase(): releases what did load when something fails', async () => {
    const { l, disposed } = setup(vi.fn(async (u: string) => (u.endsWith('webp') ? new Response('', { status: 404 }) : ok(100))) as unknown as typeof fetch);
    await expect(l.phase('boot')).rejects.toThrow('404');
    expect(disposed).toEqual(['hand']);
    expect(l.stats()).toEqual([]);
  });
  it('picks MP3 where Opus is not supported', async () => {
    expect((await setup().l.audio('bell')).value.mime).toBe('audio/webm');
    const mp3 = (await setup(undefined, false).l.audio('bell')).value;
    expect(mp3.mime).toBe('audio/mpeg');
    expect(mp3.bytes.byteLength).toBe(200);
  });
  it('ids are typed by kind', async () => {
    const { l } = setup();
    // @ts-expect-error 'bell' is audio
    await (await l.model('bell')).release();
    // @ts-expect-error no such asset
    await expect(l.model('nope')).rejects.toThrow('unknown asset');
  });
});
