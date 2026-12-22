// Post-deploy smoke test (release-game skill step 4) against a live URL — or a local server of the production
// build for rehearsal. Checks: page loads, expected version is live, no console errors or failed requests,
// the home screen renders, the 3D canvas is not blank, test hooks are absent, security headers are present.
// Exit 1 means: roll back now (RELEASE.md §Rollback).
//   node tools/ci/smoke.mjs <url> [--expect-sha <sha>] [--out reports/ci] [--game <dir>] [--no-headers]
//   node tools/ci/smoke.mjs --serve <dist-dir> [...]   rehearsal: serves a staged build locally (applies its _headers)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Gate, defaultGameDir, parseArgs, serveStatic, writeReport } from './lib.mjs';

const args = parseArgs();
const served = args.serve ? await serveStatic(args.serve) : null;
const url = served?.url ?? args._[0];
const outDir = args.out ?? 'reports/ci';
const gate = new Gate(`smoke ${url}`);
if (!url) { gate.fail('usage: smoke.mjs <url>'); gate.finish(); }
const req = createRequire(path.join(path.resolve(args.game ?? defaultGameDir), 'package.json'));
let chromium;
for (const m of ['@playwright/test', 'playwright']) { try { ({ chromium } = req(m)); break; } catch { /* next */ } }
if (!chromium) { try { ({ chromium } = await import('playwright')); } catch { gate.fail('Playwright not found'); gate.finish(); } }

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const result = { url, checks: {} };
try {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText ?? ''}`));
  const resp = await page.goto(url, { waitUntil: 'load', timeout: 60_000 });
  gate.check(resp?.ok(), `HTTP ${resp?.status()} for ${url}`);
  const headers = resp?.headers() ?? {};
  result.checks.headers = headers;
  if (!args['no-headers']) {
    for (const h of ['content-security-policy', 'x-content-type-options', 'referrer-policy']) gate.check(Boolean(headers[h]), `missing response header ${h} (infra/static/_headers not deployed?)`);
  }
  if (args['expect-sha']) {
    const v = await page.evaluate(async () => (await fetch('./version.json', { cache: 'no-store' })).json()).catch(() => null);
    result.checks.version = v;
    gate.check(v?.sha === args['expect-sha'], `live version.json sha ${v?.sha} != expected ${args['expect-sha']}`);
  }
  await page.waitForSelector('[data-action=vsai]', { timeout: 45_000 }).catch(() => gate.fail('home screen never showed the vs-AI button'));
  await page.waitForTimeout(1500);
  gate.check(await page.evaluate(() => !('__GAME__' in window)), 'window.__GAME__ exists on the live site (test build deployed?)');
  const png = await page.locator('canvas').first().screenshot();
  const stats = await page.evaluate(async (b64) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, c.width, c.height).data; const set = new Set(); let s = 0, s2 = 0;
    for (let i = 0; i < px.length; i += 4) { const l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; s += l; s2 += l * l; set.add(((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4)); }
    const n = px.length / 4; const mean = s / n; return { colours: set.size, sd: Math.sqrt(Math.max(0, s2 / n - mean * mean)) };
  }, png.toString('base64'));
  result.checks.canvas = stats;
  gate.check(stats.colours >= 3 && stats.sd >= 2, `canvas looks blank: ${JSON.stringify(stats)}`);
  fs.mkdirSync(outDir, { recursive: true });
  await page.screenshot({ path: path.join(outDir, 'smoke-home.png') });
  result.checks.errors = errors;
  gate.check(errors.length === 0, `errors on load: ${errors.slice(0, 3).join(' | ')}`);
} catch (e) {
  gate.fail(`smoke crashed: ${e.message}`);
} finally {
  await browser.close();
  await served?.close();
}
writeReport(outDir, 'smoke-report', { ...result, failures: gate.failures },
  `### Smoke: ${url}\n\n${gate.failures.length ? gate.failures.map((f) => `- ✗ ${f}`).join('\n') : '✓ all checks passed'}`);
gate.finish();
