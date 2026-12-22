// Runtime asset loader: typed ids, shared downloads, byte progress, retry, explicit disposal.
// Every load returns a Lease. Two leases on one id share one asset; the GPU memory is freed when
// the last lease is released. A failed or cancelled load leaves nothing behind, so it can be retried.

import type { AnimationClip, Object3D, Texture } from 'three';
import { fetchBytes, type FetchOptions } from './fetchBytes';
import type { AssetEntry, AssetManifest, AudioEntry, IdOf, LoadPhase, ModelEntry, TextureEntry } from './manifest';

export type ModelAsset = {
  scene: Object3D;
  animations: AnimationClip[];
  /** An independent copy with its own skeleton. It shares geometry, materials and textures with the
      lease, so keep the lease for as long as any copy is in use. */
  instantiate(): Object3D;
  dispose(): void;
};
export type AudioData = { bytes: ArrayBuffer; mime: 'audio/webm' | 'audio/mpeg' };
export type Parsers = {
  model(bytes: ArrayBuffer, e: ModelEntry): Promise<ModelAsset>;
  texture(bytes: ArrayBuffer, e: TextureEntry): Promise<Texture>;
};
export type Lease<T> = { readonly value: T; release(): void };
export type Progress = { loaded: number; total: number };
export type LoadOptions = { signal?: AbortSignal; onProgress?(p: Progress): void };

type Slot = {
  refs: number; ctl: AbortController; promise: Promise<unknown>;
  loaded: number; watchers: Set<() => void>; dispose?: () => void;
};

export class AssetLoader<M extends AssetManifest> {
  private slots = new Map<string, Slot>();

  constructor(
    private manifest: M,
    private parsers: Parsers,
    private o: { base?: string; canPlayOpus?(): boolean; net?: Pick<FetchOptions, 'fetch' | 'sleep' | 'attempts' | 'stallMs'> } = {},
  ) {}

  model(id: IdOf<M, 'model'>, o?: LoadOptions): Promise<Lease<ModelAsset>> {
    return this.lease(id, o, async (e: ModelEntry, get) => {
      const value = await this.parsers.model(await get(e.url, e.bytes), e);
      return { value, dispose: () => value.dispose() };
    });
  }

  texture(id: IdOf<M, 'texture'>, o?: LoadOptions): Promise<Lease<Texture>> {
    return this.lease(id, o, async (e: TextureEntry, get) => {
      const value = await this.parsers.texture(await get(e.url, e.bytes), e);
      return { value, dispose: () => { (value.image as { close?(): void } | null)?.close?.(); value.dispose(); } };
    });
  }

  /** Encoded bytes for `decodeAudioData`; the audio module owns the AudioContext. Decoding detaches
      the buffer, so decode once and keep the AudioBuffer. */
  audio(id: IdOf<M, 'audio'>, o?: LoadOptions): Promise<Lease<AudioData>> {
    return this.lease(id, o, async (e: AudioEntry, get) => {
      const opus = this.o.canPlayOpus?.() ?? true;
      const value: AudioData = opus
        ? { bytes: await get(e.url, e.bytes), mime: 'audio/webm' }
        : { bytes: await get(e.fallback.url, e.fallback.bytes), mime: 'audio/mpeg' };
      return { value, dispose: () => {} };
    });
  }

  /** Loads every asset of a phase with one combined progress. If one fails, all are released. */
  async phase(phase: LoadPhase, o: LoadOptions = {}): Promise<Lease<null>> {
    const list = Object.entries<AssetEntry>(this.manifest.assets).filter(([, e]) => e.load === phase);
    const total = list.reduce((n, [, e]) => n + e.bytes, 0);
    const loaded = list.map(() => 0);
    const results = await Promise.allSettled(list.map(([id, e], i) => {
      const opts: LoadOptions = {
        signal: o.signal,
        // as a share of the entry, because a fallback file has another size
        onProgress: (p) => { loaded[i] = e.bytes * (p.loaded / p.total); o.onProgress?.({ loaded: Math.round(loaded.reduce((a, b) => a + b, 0)), total }); },
      };
      return this[e.kind](id as never, opts) as Promise<Lease<unknown>>;
    }));
    const leases = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    const release = () => leases.forEach((l) => l.release());
    const bad = results.find((r) => r.status === 'rejected');
    if (bad) { release(); throw bad.reason; }
    return { value: null, release };
  }

  stats(): { id: string; refs: number }[] {
    return [...this.slots].map(([id, s]) => ({ id, refs: s.refs }));
  }

  private async lease<E extends AssetEntry, T>(
    id: string,
    o: LoadOptions = {},
    load: (e: E, get: (url: string, bytes: number) => Promise<ArrayBuffer>) => Promise<{ value: T; dispose: () => void }>,
  ): Promise<Lease<T>> {
    const entry = this.manifest.assets[id] as E | undefined;
    if (!entry) throw new Error(`unknown asset "${id}"`);
    if (o.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const slot = this.slots.get(id) ?? this.open(id, entry, load);
    slot.refs++;
    const report = () => o.onProgress?.({ loaded: slot.loaded, total: entry.bytes });
    slot.watchers.add(report);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      if (--slot.refs > 0) return;
      if (this.slots.get(id) === slot) this.slots.delete(id);
      slot.ctl.abort(); // no effect once loaded
      slot.dispose?.();
    };
    let onAbort: (() => void) | undefined;
    try {
      const aborted = new Promise<never>((_, reject) => {
        onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
        o.signal?.addEventListener('abort', onAbort, { once: true });
      });
      const value = (await Promise.race([slot.promise, aborted])) as T;
      return { value, release };
    } catch (e) {
      release();
      throw e;
    } finally {
      slot.watchers.delete(report);
      if (onAbort) o.signal?.removeEventListener('abort', onAbort);
    }
  }

  private open<E extends AssetEntry, T>(
    id: string,
    entry: E,
    load: (e: E, get: (url: string, bytes: number) => Promise<ArrayBuffer>) => Promise<{ value: T; dispose: () => void }>,
  ): Slot {
    const slot: Slot = { refs: 0, ctl: new AbortController(), promise: Promise.resolve(), loaded: 0, watchers: new Set() };
    const get = (url: string, bytes: number) => fetchBytes(new URL(url, this.o.base ?? document.baseURI).href, {
      ...this.o.net, bytes, signal: slot.ctl.signal,
      onBytes: (n) => { slot.loaded = (n / bytes) * entry.bytes; for (const w of slot.watchers) w(); },
    });
    slot.promise = load(entry, get).then(({ value, dispose }) => {
      if (slot.refs === 0) dispose(); // everyone left while it was being parsed
      else slot.dispose = dispose;
      return value;
    });
    slot.promise.catch(() => { if (this.slots.get(id) === slot) this.slots.delete(id); });
    this.slots.set(id, slot);
    return slot;
  }
}
