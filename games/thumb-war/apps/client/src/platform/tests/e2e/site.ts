// A tiny static host for the tests. `root` can be swapped (a deploy), files can be broken, and it
// can go down completely (a real connection failure, not an emulated one).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { BUILDS } from './build';

const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json',
};

export class Site {
  root: string;
  mounts: Record<string, string> = {};
  requests: string[] = [];
  /** Return a status to fail a request with. */
  fail: (p: string) => number | null = () => null;
  private server?: http.Server;
  private port = 0;

  constructor(build: string) { this.root = path.join(BUILDS, build); }
  get url(): string { return `http://localhost:${this.port}/`; }
  deploy(build: string): void { this.root = path.join(BUILDS, build); }

  async up(): Promise<this> {
    this.server = http.createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url!, 'http://x').pathname);
      this.requests.push(p);
      const status = this.fail(p);
      const mount = Object.keys(this.mounts).find((m) => p.startsWith(m));
      const file = path.join(mount ? this.mounts[mount] : this.root, mount ? p.slice(mount.length) : p === '/' ? 'index.html' : p);
      if (status || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(status ?? 404).end('no'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(fs.readFileSync(file));
    });
    await new Promise<void>((r) => this.server!.listen(this.port, r));
    this.port = (this.server.address() as { port: number }).port;
    return this;
  }
  async down(): Promise<void> {
    this.server?.closeAllConnections();
    await new Promise<void>((r) => (this.server?.listening ? this.server.close(() => r()) : r()));
  }
}
