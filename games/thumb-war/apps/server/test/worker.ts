import { build } from 'esbuild';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const SECRET = 'test-secret-0123456789abcdefghijklmnopqrstuv';

/** Bundles the Worker exactly like wrangler would, but with the mock sim registered for /verify. */
export async function bundleWorker(): Promise<string> {
  const out = await build({
    entryPoints: [join(here, '../src/index.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    external: ['cloudflare:workers'],
    plugins: [
      {
        name: 'mock-sim-registry',
        setup(b) {
          b.onResolve({ filter: /sim-registry\.ts$/ }, (args) =>
            args.importer.includes('/src/') ? { path: join(here, 'sim-registry.mock.ts') } : undefined,
          );
        },
      },
    ],
  });
  return out.outputFiles[0]!.text;
}

export async function startWorker(opts: { secret?: string; port?: number } = {}): Promise<Miniflare> {
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: await bundleWorker(),
    compatibilityDate: '2026-12-01',
    durableObjects: { ROOM: 'RoomDO', MATCHMAKER: 'MatchmakerDO' },
    bindings: opts.secret === '' ? {} : { ROOM_SECRET: opts.secret ?? SECRET },
    ...(opts.port !== undefined ? { port: opts.port, host: '127.0.0.1' } : {}),
  }));
  await mf.ready;
  return mf;
}

/** Test WebSocket client with a message queue. */
export class Client {
  private queue: unknown[] = [];
  private waiters: ((m: unknown) => void)[] = [];
  closed: { code: number; reason: string } | null = null;
  sent = 0;
  constructor(readonly ws: WebSocket) {
    ws.accept();
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(String(e.data));
      const w = this.waiters.shift();
      if (w) w(m);
      else this.queue.push(m);
    });
    ws.addEventListener('close', (e) => {
      this.closed = { code: e.code, reason: e.reason };
      for (const w of this.waiters.splice(0)) w({ t: '__closed', code: e.code, reason: e.reason });
    });
  }
  send(m: unknown) {
    this.sent++;
    this.ws.send(typeof m === 'string' ? m : JSON.stringify(m));
  }
  next<T = any>(timeoutMs = 5000): Promise<T> {
    if (this.queue.length) return Promise.resolve(this.queue.shift() as T);
    if (this.closed) return Promise.resolve({ t: '__closed', ...this.closed } as T);
    return new Promise((resolve, reject) => {
      const waiter = (m: unknown) => {
        clearTimeout(t);
        resolve(m as T);
      };
      const t = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== waiter);
        reject(new Error('timeout waiting for message'));
      }, timeoutMs);
      this.waiters.push(waiter);
    });
  }
  async waitClosed(timeoutMs = 5000) {
    const t0 = Date.now();
    while (!this.closed && Date.now() - t0 < timeoutMs) await new Promise((r) => setTimeout(r, 10));
    return this.closed;
  }
}
