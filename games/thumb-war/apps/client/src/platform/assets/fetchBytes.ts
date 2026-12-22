// Download with byte progress, a stall timeout and retries. Permanent failures (404, 403…) are
// not retried. The length is checked against the manifest, so a truncated file never reaches a parser.

export class AssetError extends Error {
  constructor(message: string, readonly url: string, readonly retryable: boolean) {
    super(message);
    this.name = 'AssetError';
  }
}

export type FetchOptions = {
  bytes: number;
  signal?: AbortSignal;
  /** Bytes of the current attempt: goes back to 0 when an attempt is restarted. */
  onBytes?(loaded: number): void;
  attempts?: number;
  stallMs?: number;
  fetch?: typeof fetch;
  sleep?(ms: number, signal?: AbortSignal): Promise<void>;
};

const abortError = () => new DOMException('Aborted', 'AbortError');

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const stop = () => { clearTimeout(t); reject(abortError()); };
    const t = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve(); }, ms);
    signal?.addEventListener('abort', stop, { once: true });
  });
}

export async function fetchBytes(url: string, o: FetchOptions): Promise<ArrayBuffer> {
  const attempts = o.attempts ?? 4;
  for (let i = 1; ; i++) {
    try {
      return await attempt(url, o, i > 1);
    } catch (e) {
      if (o.signal?.aborted) throw abortError();
      if (i >= attempts || (e instanceof AssetError && !e.retryable)) throw e;
      o.onBytes?.(0);
      await (o.sleep ?? sleep)(400 * 2 ** (i - 1) * (0.75 + Math.random() * 0.5), o.signal);
    }
  }
}

async function attempt(url: string, o: FetchOptions, isRetry: boolean): Promise<ArrayBuffer> {
  const ctl = new AbortController();
  const cancel = () => ctl.abort();
  if (o.signal?.aborted) throw abortError();
  o.signal?.addEventListener('abort', cancel, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const alive = () => { clearTimeout(timer); timer = setTimeout(cancel, o.stallMs ?? 15_000); };
  try {
    alive();
    const res = await (o.fetch ?? fetch)(url, { signal: ctl.signal, cache: isRetry ? 'reload' : 'default' });
    if (!res.ok) throw new AssetError(`HTTP ${res.status} for ${url}`, url, res.status >= 500 || res.status === 408 || res.status === 429);
    if (!res.body) throw new AssetError(`no body for ${url}`, url, true);
    const out = new Uint8Array(o.bytes);
    let n = 0;
    const reader = res.body.getReader();
    for (let c = await reader.read(); !c.done; c = await reader.read()) {
      alive();
      if (n + c.value.length > o.bytes) {
        void reader.cancel().catch(() => {});
        throw new AssetError(`${url} is larger than the manifest says`, url, true);
      }
      out.set(c.value, n);
      n += c.value.length;
      o.onBytes?.(n);
    }
    if (n !== o.bytes) throw new AssetError(`${url}: got ${n} of ${o.bytes} bytes`, url, true);
    return out.buffer;
  } catch (e) {
    if (ctl.signal.aborted && !o.signal?.aborted) throw new AssetError(`${url} stalled`, url, true);
    throw e;
  } finally {
    clearTimeout(timer);
    o.signal?.removeEventListener('abort', cancel);
  }
}
