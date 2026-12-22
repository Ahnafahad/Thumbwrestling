import { build } from 'esbuild';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const SECRET = 'test-secret-0123456789abcdefghijklmnopqrstuv';

/** Bundles the Worker exactly like wrangler would, but with the mock sim registered for /verify. */
export async function bundleWorker(opts: { registry?: string; limits?: string; entry?: string; economy?: string } = {}): Promise<string> {
  const out = await build({
    entryPoints: [join(here, opts.entry ?? '../src/index.ts')],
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
            args.importer.includes('/src/') ? { path: join(here, opts.registry ?? 'sim-registry.mock.ts') } : undefined,
          );
          b.onResolve({ filter: /economy-config\.ts$/ }, (args) =>
            opts.economy && args.importer.includes('/src/') ? { path: join(here, opts.economy) } : undefined,
          );
          // Drills shorten timeouts by swapping src/limits.ts (the replacement re-exports the real one).
          b.onResolve({ filter: /\/limits\.ts$/ }, (args) =>
            opts.limits && args.importer.includes('/src/') ? { path: join(here, opts.limits) } : undefined,
          );
        },
      },
    ],
  });
  return out.outputFiles[0]!.text;
}

export interface WorkerOptions {
  secret?: string;
  port?: number;
  /** Test files (relative to test/) swapped in for src/sim-registry.ts, src/limits.ts and the entry point. */
  registry?: string;
  limits?: string;
  entry?: string;
  economy?: string;
  /** Plain-text vars, e.g. ALLOWED_ORIGINS. */
  vars?: Record<string, string>;
  /** Directory for Durable Object storage, so a test can restart the runtime and keep the data. */
  persist?: string;
  /** Edge rate-limit binding (requests per 60 s per key). Off unless set. */
  edgeLimit?: number;
  /** Receives everything the Worker logs. */
  onLog?: (line: string) => void;
}

export async function startWorker(opts: WorkerOptions = {}): Promise<Miniflare> {
  const mf = new Miniflare({
    ...convertV4MiniflareOptions({
    modules: true,
    script: await bundleWorker(opts),
    compatibilityDate: '2026-12-01',
    // SQLite-backed, like new_sqlite_classes in wrangler.jsonc.
    durableObjects: { ROOM: { className: 'RoomDO', useSQLite: true }, MATCHMAKER: { className: 'MatchmakerDO', useSQLite: true }, PLAYER: { className: 'PlayerDO', useSQLite: true } },
    bindings: { ...(opts.secret === '' ? {} : { ROOM_SECRET: opts.secret ?? SECRET }), ...opts.vars },
    ...(opts.edgeLimit ? { ratelimits: { EDGE_LIMIT: { namespace_id: '1001', simple: { limit: opts.edgeLimit, period: 60 } } } } : {}),
    ...(opts.onLog
      ? { handleStructuredLogs: (l: { message: string }) => opts.onLog!(l.message) }
      : {}),
    ...(opts.port !== undefined ? { port: opts.port, host: '127.0.0.1' } : {}),
    }),
    ...(opts.persist ? { resourcePersistencePath: opts.persist } : {}),
  });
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
