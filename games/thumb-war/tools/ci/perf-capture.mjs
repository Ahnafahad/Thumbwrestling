// Render budgets (ART_DIRECTION §12, bible §15.1) and frame-time capture (bible §16.7) from a real vs-AI fight
// in the TEST build of apps/client. WebGL2 is instrumented at the context level (draw calls, triangles per
// framebuffer pass, live texture/buffer/renderbuffer bytes), so the numbers don't depend on the renderer's own
// bookkeeping; the client's test-mode stats hook (window.__GAME__.renderer(), three.js renderer.info) is recorded
// alongside as a cross-check. Software GL (SwiftShader) frame times are a FLOOR, not a target: they only gate
// catastrophic regressions. Real-device 60 fps checks are the CD's (bible §16.7).
//   node tools/ci/perf-capture.mjs <dist-test-dir> [--out reports/ci] [--seconds 6] [--game <dir>] [--enforce]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Gate, budgets, defaultGameDir, mb, parseArgs, writeReport } from './lib.mjs';

const args = parseArgs();
const root = args._[0];
const outDir = args.out ?? 'reports/ci';
const seconds = Number(args.seconds ?? 6);
const gameDir = path.resolve(args.game ?? defaultGameDir);
const B = budgets();
const gate = new Gate('render budgets + frame time');
if (!root || !fs.existsSync(path.join(root, 'index.html'))) { gate.fail(`no index.html in ${root}`); gate.finish(); }

// Playwright comes from the game's own node_modules (pinned @playwright/test), falling back to a global install.
const req = createRequire(path.join(gameDir, 'package.json'));
let chromium;
for (const m of ['@playwright/test', 'playwright']) { try { ({ chromium } = req(m)); break; } catch { /* next */ } }
if (!chromium) { try { ({ chromium } = await import('playwright')); } catch { /* none */ } }
if (!chromium) { gate.fail('Playwright not found (npm ci in the game folder first)'); gate.finish(); }

// ---- tiny static server for the test build (no vite needed) ----
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.ogg': 'audio/ogg', '.webm': 'audio/webm', '.mp3': 'audio/mpeg' };
const absRoot = path.resolve(root);
const server = http.createServer((q, s) => {
  const p = path.normalize(path.join(absRoot, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  const file = p.startsWith(absRoot) && fs.existsSync(p) && fs.statSync(p).isFile() ? p : path.join(absRoot, 'index.html');
  s.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(s);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// ---- WebGL2 instrumentation, injected before any page script ----
function instrument() {
  const S = (window.__GLSTATS__ = { frames: [], cur: null, lastTs: -1, live: { tex: 0, rt: 0, buf: 0, rb: 0 }, contexts: 0 });
  const newFrame = () => ({ draws: 0, tris: 0, passes: new Map() });
  S.cur = newFrame();
  const close = () => {
    const f = S.cur;
    if (f.draws > 0) {
      let maxPassTris = 0;
      for (const p of f.passes.values()) maxPassTris = Math.max(maxPassTris, p.tris);
      S.frames.push({ draws: f.draws, tris: f.tris, maxPassTris, passes: f.passes.size, t: performance.now() });
    }
    S.cur = newFrame();
  };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((ts) => { if (ts !== S.lastTs) { close(); S.lastTs = ts; } cb(ts); });

  const TRI = (mode, count) => (mode === 4 ? Math.floor(count / 3) : mode === 5 || mode === 6 ? Math.max(0, count - 2) : 0);
  const sizeOf = new WeakMap(); // GL object -> bytes
  const BPP = (fmt) => ({ 0x8058: 4, 0x8051: 3, 0x881a: 8, 0x8814: 16, 0x822e: 4, 0x8229: 1, 0x822b: 2, 0x81a6: 3, 0x8cac: 4, 0x88f0: 4, 0x8c43: 4, 0x8d62: 2, 0x8c3a: 4, 0x8c3d: 4, 0x8230: 8, 0x822c: 2, 0x822f: 4, 0x8cad: 5 })[fmt] ?? 4;
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const gl = orig.call(this, type, attrs);
    if (!gl || type !== 'webgl2' || gl.__instrumented) return gl;
    gl.__instrumented = true;
    S.contexts++;
    let fb = null;
    const fbId = new WeakMap(); let nextFb = 1;
    const boundTex = new Map(); let unit = 0;
    const boundBuf = new Map(); let boundRb = null;
    const wrap = (name, after) => { const f = gl[name]; gl[name] = function (...a) { const r = f.apply(this, a); after(a, r); return r; }; };
    const draw = (mode, count, inst = 1) => {
      const t = TRI(mode, count) * inst;
      S.cur.draws++; S.cur.tris += t;
      const key = fb ? (fbId.get(fb) ?? (fbId.set(fb, nextFb++), fbId.get(fb))) : 0;
      const p = S.cur.passes.get(key) ?? { draws: 0, tris: 0 };
      p.draws++; p.tris += t; S.cur.passes.set(key, p);
    };
    wrap('bindFramebuffer', ([target, f]) => { if (target === gl.FRAMEBUFFER || target === gl.DRAW_FRAMEBUFFER) fb = f; });
    wrap('drawArrays', ([m, , c]) => draw(m, c));
    wrap('drawElements', ([m, c]) => draw(m, c));
    wrap('drawRangeElements', ([m, , , c]) => draw(m, c));
    wrap('drawArraysInstanced', ([m, , c, n]) => draw(m, c, n));
    wrap('drawElementsInstanced', ([m, c, , , n]) => draw(m, c, n));
    wrap('activeTexture', ([u]) => { unit = u; });
    wrap('bindTexture', ([target, t]) => boundTex.set(`${unit}:${target}`, t));
    const setTex = (target, bytes) => {
      const key = target >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && target <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z ? gl.TEXTURE_CUBE_MAP : target;
      const t = boundTex.get(`${unit}:${key}`); if (!t) return;
      // re-specifying a face (e.g. a render target resize) replaces its allocation instead of adding to it
      const rec = sizeOf.get(t) ?? { bytes: 0, rt: false, face: {} };
      rec.face ??= {};
      const delta = bytes - (rec.face[target] ?? 0);
      rec.face[target] = bytes; rec.mip = false;
      S.live[rec.rt ? 'rt' : 'tex'] += delta; rec.bytes += delta; sizeOf.set(t, rec);
    };
    const faces = (target) => (target === gl.TEXTURE_CUBE_MAP ? 6 : 1);
    const mipSum = (w, h, levels) => { let s = 0; for (let i = 0; i < levels; i++) s += Math.max(1, w >> i) * Math.max(1, h >> i); return s; };
    wrap('texStorage2D', ([target, levels, fmt, w, h]) => setTex(target, mipSum(w, h, levels) * BPP(fmt) * faces(target)));
    wrap('texStorage3D', ([target, levels, fmt, w, h, d]) => setTex(target, mipSum(w, h, levels) * d * BPP(fmt)));
    wrap('texImage2D', (a) => {
      const [target, level] = a;
      if (level !== 0) return;
      let w, h, fmt;
      if (a.length >= 8) [w, h, fmt] = [a[3], a[4], a[2]];
      else { const src = a[5]; w = src?.width ?? src?.videoWidth ?? 0; h = src?.height ?? src?.videoHeight ?? 0; fmt = a[2]; }
      setTex(target, w * h * BPP(fmt));
    });
    wrap('compressedTexImage2D', ([target, level, , , , , data]) => setTex(target, data?.byteLength ?? 0));
    wrap('generateMipmap', ([target]) => { const t = boundTex.get(`${unit}:${target}`); const r = t && sizeOf.get(t); if (r && !r.mip) { r.mip = true; const extra = Math.round(r.bytes / 3); r.bytes += extra; S.live[r.rt ? 'rt' : 'tex'] += extra; } });
    wrap('deleteTexture', ([t]) => { const r = t && sizeOf.get(t); if (r) { S.live[r.rt ? 'rt' : 'tex'] -= r.bytes; sizeOf.delete(t); } });
    // A texture attached to a framebuffer is a render target (shadow map, post chain), not an art asset.
    const markRt = (t) => { const r = t && sizeOf.get(t); if (r && !r.rt) { r.rt = true; S.live.tex -= r.bytes; S.live.rt += r.bytes; } else if (t && !r) sizeOf.set(t, { bytes: 0, rt: true }); };
    wrap('framebufferTexture2D', ([, , , t]) => markRt(t));
    wrap('framebufferTextureLayer', ([, , t]) => markRt(t));
    wrap('bindBuffer', ([target, b]) => boundBuf.set(target, b));
    wrap('bufferData', ([target, data]) => {
      const b = boundBuf.get(target); if (!b) return;
      const bytes = typeof data === 'number' ? data : data?.byteLength ?? 0;
      const prev = sizeOf.get(b)?.bytes ?? 0; S.live.buf += bytes - prev; sizeOf.set(b, { bytes });
    });
    wrap('deleteBuffer', ([b]) => { const r = b && sizeOf.get(b); if (r) { S.live.buf -= r.bytes; sizeOf.delete(b); } });
    wrap('bindRenderbuffer', ([, r]) => { boundRb = r; });
    const rbStore = (samples, fmt, w, h) => { if (!boundRb) return; const bytes = w * h * BPP(fmt) * Math.max(1, samples); const prev = sizeOf.get(boundRb)?.bytes ?? 0; S.live.rb += bytes - prev; sizeOf.set(boundRb, { bytes }); };
    wrap('renderbufferStorage', ([, fmt, w, h]) => rbStore(1, fmt, w, h));
    wrap('renderbufferStorageMultisample', ([, s, fmt, w, h]) => rbStore(s, fmt, w, h));
    return gl;
  };
}

const pct = (xs, p) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]; };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const passes = {};
const consoleErrors = [];
try {
  for (const [name, query] of [['budget', '?seed=7&fast'], ['frametime', '?seed=7&fast&low']]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${name}: ${m.text()}`); });
    page.on('pageerror', (e) => consoleErrors.push(`${name}: ${e.message}`));
    await page.addInitScript(instrument);
    await page.goto(base + '/' + query);
    const hasHooks = await page.waitForFunction(() => Boolean(window.__GAME__?.getState), undefined, { timeout: 45_000 }).then(() => true, () => false);
    if (!gate.check(hasHooks, `${name}: window.__GAME__ never appeared — is ${root} a --mode test build?`)) { await page.close(); continue; }
    await page.click('[data-action=vsai]');
    await page.click('[data-action=start-ai]');
    const fighting = await page.waitForFunction(() => window.__GAME__.getState().flow === 'fight', undefined, { timeout: 45_000 }).then(() => true, () => false);
    if (!gate.check(fighting, `${name}: the fight never started (flow != 'fight')`)) { await page.close(); continue; }
    await page.evaluate(() => { window.__GLSTATS__.frames.length = 0; });
    // exercise the fight with real key input while sampling
    const t0 = Date.now();
    const keys = ['KeyD', 'KeyA', 'KeyW', 'KeyS', 'Space'];
    for (let i = 0; Date.now() - t0 < seconds * 1000; i++) { await page.keyboard.press(keys[i % keys.length]); await page.waitForTimeout(180); }
    const res = await page.evaluate(() => {
      const S = window.__GLSTATS__;
      const st = window.__GAME__.getState();
      return { frames: S.frames.slice(), live: S.live, contexts: S.contexts, hook: window.__GAME__.renderer?.() ?? null, flow: st.flow, simFrame: st.frame, droppedMs: st.droppedMs };
    });
    fs.mkdirSync(outDir, { recursive: true });
    await page.screenshot({ path: path.join(outDir, `perf-${name}.png`) });
    await page.close();
    const f = res.frames;
    const dt = f.slice(1).map((x, i) => x.t - f[i].t);
    passes[name] = {
      samples: f.length, contexts: res.contexts, flowAtEnd: res.flow, simFrame: res.simFrame, droppedMs: res.droppedMs,
      drawCalls: { p50: pct(f.map((x) => x.draws), 50), p95: pct(f.map((x) => x.draws), 95), max: Math.max(0, ...f.map((x) => x.draws)) },
      trianglesLargestPass: { p50: pct(f.map((x) => x.maxPassTris), 50), p95: pct(f.map((x) => x.maxPassTris), 95), max: Math.max(0, ...f.map((x) => x.maxPassTris)) },
      trianglesAllPasses: { p95: pct(f.map((x) => x.tris), 95) },
      passesPerFrame: pct(f.map((x) => x.passes), 50),
      frameMs: { p50: pct(dt, 50), p95: pct(dt, 95), p99: pct(dt, 99), max: Math.max(0, ...dt) },
      memory: { textureBytes: res.live.tex, renderTargetBytes: res.live.rt, bufferBytes: res.live.buf, renderbufferBytes: res.live.rb, gpuBytes: res.live.tex + res.live.rt + res.live.buf + res.live.rb },
      hookRendererInfo: res.hook,
    };
  }
} finally {
  await browser.close();
  server.close();
}

const R = B.render, F = B.frameTime;
const bp = passes.budget, ft = passes.frametime;
// Render budgets are the P5 exit gate (bible §18). Until budgets.json sets render.enforce = "fail" (or --enforce is
// passed), an overrun is reported as a warning annotation instead of failing the build. Capture problems always fail.
const enforceRender = args.enforce === true || R.enforce === 'fail';
const rcheck = (ok, msg) => { if (!ok) (enforceRender ? gate.fail(msg) : gate.warn(`[report-only until P5] ${msg}`)); return ok; };
if (bp) {
  gate.check(bp.contexts >= 1, 'budget: no WebGL2 context was created');
  gate.check(bp.samples >= F.minSamples, `budget: only ${bp.samples} rendered frames sampled (need ${F.minSamples})`);
  rcheck(bp.drawCalls.p95 <= R.drawCalls, `draw calls p95 ${bp.drawCalls.p95} > ${R.drawCalls}`);
  if (bp.drawCalls.max > R.drawCalls) gate.warn(`draw calls max ${bp.drawCalls.max} > ${R.drawCalls} on some frame(s)`);
  rcheck(bp.trianglesLargestPass.p95 <= R.triangles, `triangles on screen p95 ${bp.trianglesLargestPass.p95} > ${R.triangles}`);
  rcheck(bp.memory.textureBytes <= R.textureBytes, `asset texture memory ${mb(bp.memory.textureBytes)} > ${mb(R.textureBytes)}`);
  rcheck(bp.memory.gpuBytes <= R.gpuBytes, `estimated GPU memory ${mb(bp.memory.gpuBytes)} > ${mb(R.gpuBytes)}`);
}
if (ft) {
  gate.check(ft.samples >= F.minSamples, `frametime: only ${ft.samples} frames sampled (need ${F.minSamples})`);
  gate.check(ft.frameMs.p50 <= F.maxP50Ms, `software-GL frame time p50 ${ft.frameMs.p50.toFixed(1)} ms > ${F.maxP50Ms} ms (catastrophic-regression floor)`);
  gate.check(ft.frameMs.p95 <= F.maxP95Ms, `software-GL frame time p95 ${ft.frameMs.p95.toFixed(1)} ms > ${F.maxP95Ms} ms (catastrophic-regression floor)`);
}
gate.check(consoleErrors.length === 0, `console errors during capture: ${consoleErrors.slice(0, 3).join(' | ')}`);

const row = (label, v, budget) => `| ${label} | ${v} | ${budget} |`;
const md = !bp ? '### Thumb War render budgets\n\nNo capture (see errors).' : [
  `### Thumb War render budgets (full quality, SwiftShader) — ${enforceRender ? 'ENFORCED' : 'report-only until P5'}`, '',
  '| Metric | Measured | Budget |', '|---|---:|---:|',
  row('Draw calls / frame (p95, max)', `${bp.drawCalls.p95}, ${bp.drawCalls.max}`, R.drawCalls),
  row('Triangles, largest pass (p95)', bp.trianglesLargestPass.p95, R.triangles),
  row('Triangles, all passes (p95)', bp.trianglesAllPasses.p95, '—'),
  row('Framebuffer passes / frame', bp.passesPerFrame, '—'),
  row('Asset texture memory (est.)', mb(bp.memory.textureBytes), mb(R.textureBytes)),
  row('Render-target memory (est.)', mb(bp.memory.renderTargetBytes), '—'),
  row('GPU memory (est.)', mb(bp.memory.gpuBytes), mb(R.gpuBytes)),
  row('three.js renderer.info (hook)', bp.hookRendererInfo ? `${bp.hookRendererInfo.calls} calls, ${bp.hookRendererInfo.triangles} tris` : 'hook absent', '—'),
  '', ft ? `**Frame time (low quality, software GL = floor, not target):** p50 ${ft.frameMs.p50.toFixed(1)} ms · p95 ${ft.frameMs.p95.toFixed(1)} ms · p99 ${ft.frameMs.p99.toFixed(1)} ms over ${ft.samples} frames. Real-device 60 fps is checked by the CD (§16.7).` : '',
].join('\n');
writeReport(outDir, 'perf-report', { root, budgets: B, passes, consoleErrors }, md);
console.log(md);
gate.finish();
