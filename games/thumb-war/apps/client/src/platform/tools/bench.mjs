// Frame-time benchmark: plays the same seeded bout at each quality tier and reports the timings.
//   npm run build:test && node src/platform/tools/bench.mjs [--seconds 8] [--tiers low,medium,high] [--out file.json]
// On a real Android phone (USB debugging on, Chrome open):
//   adb forward tcp:9222 localabstract:chrome_devtools_remote && adb reverse tcp:4291 tcp:4291
//   node src/platform/tools/bench.mjs --cdp http://localhost:9222
// Without --cdp it runs on this machine. On software GL (SwiftShader, as in CI and the cloud) the
// numbers only compare one build or tier with another. They say nothing about phones.
import { chromium, devices } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { preview } from 'vite';

const root = path.resolve(import.meta.dirname, '../../..');
const { values: o } = parseArgs({ options: { seconds: { type: 'string', default: '8' }, tiers: { type: 'string', default: 'low,medium,high' }, cdp: { type: 'string' }, out: { type: 'string' } } });
if (!fs.existsSync(path.join(root, 'dist-test/index.html'))) { console.error('run `npm run build:test` first'); process.exit(2); }

const server = await preview({ root, logLevel: 'warn', build: { outDir: 'dist-test' }, preview: { port: 4291, strictPort: true } });
const browser = o.cdp ? await chromium.connectOverCDP(o.cdp) : await chromium.launch();
const context = o.cdp ? browser.contexts()[0] : await browser.newContext(devices['Pixel 7']);
const rows = [];
let gpu = '';
try {
  for (const tier of o.tiers.split(',')) {
    const page = await context.newPage();
    try {
      await page.goto(`http://localhost:4291/?quality=${tier}&fast&seed=5`);
      await page.waitForFunction(() => window.__GAME__?.getState().screen === 'home', undefined, { timeout: 90_000 });
      await page.click('[data-action=vsai]');
      await page.click('[data-action=start-ai]');
      await page.waitForFunction(() => window.__GAME__.getState().flow === 'fight', undefined, { timeout: 60_000 });
      await page.waitForTimeout(1500); // first-use uploads are load time, not frame time
      const read = () => page.evaluate(() => { const s = window.__GAME__.getState(); return { t: performance.now(), ticks: s.ticks, dropped: s.droppedMs, flow: s.flow }; });
      await page.evaluate(() => window.__GAME__.platform.resetPerf());
      const a = await read();
      await page.waitForTimeout(Number(o.seconds) * 1000);
      const b = await read();
      const { perf, state, draw } = await page.evaluate(() => ({ perf: window.__GAME__.platform.perf(), state: window.__GAME__.platform.state(), draw: window.__GAME__.renderer() }));
      gpu = state.signals.gpu ?? 'unknown';
      rows.push({
        tier, pixelRatio: state.pixelRatio, fps: perf.fps, interval: perf.interval, cpu: perf.cpu, over20ms: perf.over20ms, calls: draw.calls, triangles: draw.triangles,
        ticksPerSecond: Math.round(((b.ticks - a.ticks) * 10_000) / (b.t - a.t - (b.dropped - a.dropped))) / 10, droppedMs: Math.round(b.dropped - a.dropped), wholeWindowInFight: b.flow === 'fight',
      });
    } finally {
      await page.close();
    }
  }
} finally {
  if (!o.cdp) await browser.close();
  await server.close();
}
const software = /swiftshader|llvmpipe|software/i.test(gpu);
const result = { gpu, software, note: software ? 'Software rendering: NOT phone timings. Compare runs on this machine only.' : 'Hardware GPU. interval is limited by the display refresh rate.', rows };
console.table(rows.map((r) => ({ tier: r.tier, ratio: r.pixelRatio, fps: r.fps, 'interval p50': r.interval.p50, p95: r.interval.p95, p99: r.interval.p99, 'cpu p50': r.cpu.p50, 'cpu p95': r.cpu.p95, calls: r.calls, tris: r.triangles, 'sim ticks/s': r.ticksPerSecond, 'dropped ms': r.droppedMs })));
console.log(`GPU: ${gpu}\n${result.note}`);
if (o.out) fs.writeFileSync(o.out, JSON.stringify(result, null, 2) + '\n');
process.exit(0); // a CDP connection would keep the process alive
