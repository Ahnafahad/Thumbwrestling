// Shared helpers for the Thumb War CI gates. Node built-ins only: tools/ci deliberately has no package.json,
// so it never becomes an npm workspace (the root's "tools/*" glob only picks folders with a package.json).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const here = path.dirname(fileURLToPath(import.meta.url));
export const defaultGameDir = path.resolve(here, '../..');

/** Minimal flag parser: --key value, --flag (boolean), positional args. */
export function parseArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { out._.push(a); continue; }
    const [k, inline] = a.slice(2).split('=', 2);
    if (inline !== undefined) out[k] = inline;
    else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) out[k] = argv[++i];
    else out[k] = true;
  }
  return out;
}

export const readJson = (p, fallback) => {
  if (!fs.existsSync(p)) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing file: ${p}`);
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
};

export const budgets = () => readJson(path.join(here, 'budgets.json'));

/** Resolves npm workspace globs ("packages/*", "apps/client") to folders that contain a package.json. */
export function resolveWorkspaces(gameDir, patterns = []) {
  const dirs = new Set();
  for (const pat of patterns) {
    if (pat.endsWith('/*')) {
      const base = path.join(gameDir, pat.slice(0, -2));
      if (!fs.existsSync(base)) continue;
      for (const e of fs.readdirSync(base, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        if (e.isDirectory() && fs.existsSync(path.join(base, e.name, 'package.json'))) dirs.add(path.posix.join(pat.slice(0, -2), e.name));
      }
    } else if (pat.includes('*')) {
      throw new Error(`unsupported workspace glob "${pat}" (only "dir/*" and literal paths)`);
    } else if (fs.existsSync(path.join(gameDir, pat, 'package.json'))) {
      dirs.add(pat.replace(/\/$/, ''));
    }
  }
  return [...dirs].map((dir) => {
    const pkg = readJson(path.join(gameDir, dir, 'package.json'));
    return { dir, name: pkg.name ?? dir, scripts: pkg.scripts ?? {}, deps: Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }) };
  });
}

export function walk(dir, filter = () => true) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const rec = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) rec(p);
      else if (filter(p)) out.push(p);
    }
  };
  rec(dir);
  return out.sort();
}

export function sizes(file) {
  const buf = fs.readFileSync(file);
  return {
    raw: buf.length,
    gz: zlib.gzipSync(buf, { level: 9 }).length,
    br: zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  };
}

export const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
export const mb = (n) => `${(n / 1048576).toFixed(2)} MB`;

/** Writes a JSON report and a Markdown summary; appends the summary to the GitHub job summary when present. */
export function writeReport(outDir, name, json, markdown) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(json, null, 2) + '\n');
  if (markdown) {
    fs.writeFileSync(path.join(outDir, `${name}.md`), markdown + '\n');
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown + '\n\n');
  }
}

/** Collects failures; prints them and exits non-zero at the end of a gate. */
export class Gate {
  constructor(name) { this.name = name; this.failures = []; this.warnings = []; }
  fail(msg) { this.failures.push(msg); }
  warn(msg) { this.warnings.push(msg); }
  check(ok, msg) { if (!ok) this.fail(msg); return ok; }
  finish() {
    for (const w of this.warnings) console.warn(`::warning title=${this.name}::${w}`);
    for (const f of this.failures) console.error(`::error title=${this.name}::${f}`);
    if (this.failures.length) {
      console.error(`✗ ${this.name}: ${this.failures.length} failure(s)`);
      process.exit(1);
    }
    console.log(`✓ ${this.name}: passed${this.warnings.length ? ` with ${this.warnings.length} warning(s)` : ''}`);
  }
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.ogg': 'audio/ogg', '.webm': 'audio/webm', '.mp3': 'audio/mpeg' };

/** Parses a Cloudflare-style _headers file into [{ pattern: RegExp, headers: [[k, v]] }]. */
export function parseHeadersFile(text) {
  const rules = [];
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) rules.push({ pattern: new RegExp('^' + line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'), headers: [] });
    else if (rules.length) { const i = line.indexOf(':'); rules.at(-1).headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); }
  }
  return rules;
}

/**
 * Serves a built folder on 127.0.0.1 like Workers Static Assets in SPA mode: unknown paths fall back to
 * index.html and a _headers file in the folder is applied. Returns { url, close }.
 */
export async function serveStatic(dir) {
  const http = await import('node:http');
  const root = path.resolve(dir);
  const hf = path.join(root, '_headers');
  const rules = fs.existsSync(hf) ? parseHeadersFile(fs.readFileSync(hf, 'utf8')) : [];
  const server = http.createServer((q, s) => {
    const urlPath = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const p = path.normalize(path.join(root, urlPath));
    const file = p.startsWith(root) && fs.existsSync(p) && fs.statSync(p).isFile() && path.basename(p) !== '_headers' ? p : path.join(root, 'index.html');
    const headers = { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' };
    for (const r of rules) if (r.pattern.test(urlPath)) for (const [k, v] of r.headers) headers[k.toLowerCase()] = v;
    s.writeHead(200, headers);
    fs.createReadStream(file).pipe(s);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((r) => server.close(r)) };
}
