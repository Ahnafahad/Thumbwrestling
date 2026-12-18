// Renders every camera preset (portrait phone frame) plus a landscape side view, then a contact sheet.
// Usage (from lookdev/): node camera/render.mjs  ->  camera/out/*.png, camera/out/camera-sheet.png
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { extname, join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const lookdev = join(here, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
// serve camera/ at /, and node_modules/three at /vendor/three (same layout as the published page)
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const file = p.startsWith('/vendor/three/') ? join(lookdev, 'node_modules/three', p.slice(14)) : join(here, p);
    if (!normalize(file).startsWith(lookdev)) throw new Error('outside');
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
}).listen(0);
const port = server.address().port;
const out = join(here, 'out');
await mkdir(out, { recursive: true });

const PRESETS = ['knuckle', 'high', 'top', 'threeq', 'shoulder', 'broadcast', 'side', 'hero']; // ids from scene.js
const shots = [...PRESETS.map((id) => ({ id, w: 390, h: 844 })), { id: 'side', w: 844, h: 390, suffix: '-landscape' }];
const browser = await chromium.launch();
const files = [];
for (const s of shots) {
  const page = await browser.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://localhost:${port}/?still=1&t=1.5&cam=${s.id}`);
  await page.waitForFunction(() => window.__READY === true, null, { timeout: 120_000 });
  const f = join(out, `${s.id}${s.suffix || ''}.png`);
  await page.screenshot({ path: f });
  if (errors.length) { console.error(s.id, errors); process.exitCode = 1; }
  files.push(f); console.log('rendered', f);
  await page.close();
}
await browser.close();
server.close();

const names = { knuckle: '1 Over-the-Knuckle (A)', high: '2 High Knuckle', top: '3 Top-Down', threeq: '4 Three-Quarter', shoulder: '5 Low Over-the-Shoulder', broadcast: '6 Ringside Broadcast', side: '7 Side Profile (B)', hero: '8 Hero Low Angle' };
const tiles = files.slice(0, 8).map((f, i) => ['(', f, '-resize', 'x700', '-gravity', 'north', '-background', '#0d0a12', '-splice', '0x46', '-fill', '#f2b33a', '-font', 'Inter-Bold', '-pointsize', '22', '-annotate', '+0+10', names[PRESETS[i]], ')']).flat();
const row1 = join(out, 'row1.png'), row2 = join(out, 'row2.png'), sheet = join(out, 'camera-sheet.png');
execFileSync('convert', [...tiles.slice(0, tiles.length / 2), '-bordercolor', '#0d0a12', '-border', '8', '+append', row1]);
execFileSync('convert', [...tiles.slice(tiles.length / 2), '-bordercolor', '#0d0a12', '-border', '8', '+append', row2]);
execFileSync('convert', [row1, row2, '-append', sheet]);
await rm(row1); await rm(row2);
console.log('sheet', sheet);
