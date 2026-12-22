// Proves every CI gate both passes on a good input and FAILS on a deliberately broken one (a gate that can't fail
// is decoration). Fixtures are generated in a temp folder at run time; nothing here touches the real game.
//   node tools/ci/selftest.mjs [--no-browser | --only-browser] [--keep]
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defaultGameDir, here, parseArgs } from './lib.mjs';

const args = parseArgs();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tw-ci-selftest-'));
const results = [];
const write = (p, content) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content); return p; };
const json = (p, v) => write(p, JSON.stringify(v, null, 2));
const gate = (script, argv, opts = {}) => spawnSync(process.execPath, [path.join(here, script), ...argv], { encoding: 'utf8', cwd: opts.cwd ?? tmp, env: { ...process.env, GITHUB_STEP_SUMMARY: '', GITHUB_OUTPUT: '' }, timeout: 240_000 });
const record = (r) => { results.push(r); console.log(`${r.ok ? '✓' : '✗'} [check ] ${r.label}`); };
function expectExit(label, script, argv, want, opts) {
  const r = gate(script, argv, opts);
  const got = r.status === 0 ? 'pass' : 'fail';
  const ok = got === want && (opts?.match ? opts.match.test(r.stdout + r.stderr) : true);
  results.push({ label, want, got, ok });
  console.log(`${ok ? '✓' : '✗'} [${want === 'pass' ? 'good ' : 'broken'}] ${label} → ${got}`);
  if (!ok) console.log((r.stdout + r.stderr).split('\n').slice(-15).map((l) => '    ' + l).join('\n'));
  return r;
}

if (!args['only-browser']) {
  // ---- discover + run-scripts ----
  const g = path.join(tmp, 'game');
  json(path.join(g, 'package.json'), { name: 'g', private: true, workspaces: ['packages/*', 'apps/*'] });
  json(path.join(g, 'packages/a/package.json'), { name: 'a', scripts: { test: 'node -e "process.exit(0)"', typecheck: 'node -e "process.exit(0)"' } });
  json(path.join(g, 'packages/b/package.json'), { name: 'b', scripts: { test: 'node -e "process.exit(0)"' } });
  fs.mkdirSync(path.join(g, 'packages/not-a-workspace'), { recursive: true });
  const d = gate('discover.mjs', ['--game', g]);
  const dj = JSON.parse(d.stdout);
  record({ label: 'discover lists only folders with package.json', want: 'pass', got: dj.workspaces.length === 2 ? 'pass' : 'fail', ok: dj.workspaces.length === 2 });
  const empty = gate('discover.mjs', ['--game', path.join(tmp, 'nothing')]);
  record({ label: 'discover: no game code yet → hasGame=false', want: 'pass', got: /"hasGame": false/.test(empty.stdout) ? 'pass' : 'fail', ok: /"hasGame": false/.test(empty.stdout) });
  expectExit('run-scripts test, all green', 'run-scripts.mjs', ['test', '--game', g], 'pass');
  json(path.join(g, 'packages/b/package.json'), { name: 'b', scripts: { test: 'node -e "process.exit(3)"' } });
  expectExit('run-scripts test, one workspace fails', 'run-scripts.mjs', ['test', '--game', g], 'fail', { match: /packages\/b/ });
  expectExit('run-scripts with nothing to run', 'run-scripts.mjs', ['lint', '--game', g], 'fail');
  expectExit('run-scripts --allow-none with nothing to run', 'run-scripts.mjs', ['lint', '--game', g, '--allow-none'], 'pass');
  // dedup: a workspace script the root script already runs (via -w) must not run a second time
  json(path.join(g, 'package.json'), { name: 'g', private: true, workspaces: ['packages/*', 'apps/*'], scripts: { test: 'echo root runs -w b' } });
  expectExit('run-scripts skips a workspace the root script already runs', 'run-scripts.mjs', ['test', '--game', g], 'pass', { match: /packages\/b: "test" is run by the root script/ });
  const tj = JSON.parse(gate('discover.mjs', ['--game', g]).stdout);
  const ids = tj.unitTargets.map((t) => t.id).join(',');
  record({ label: `discover: parallel unit targets = root + uncovered workspaces (${ids})`, want: 'pass', got: ids === 'root,packages/a' ? 'pass' : 'fail', ok: ids === 'root,packages/a' });
  expectExit('run-scripts --only root', 'run-scripts.mjs', ['test', '--game', g, '--only', 'root'], 'pass', { match: /\(root\)/ });
  expectExit('run-scripts on a tree with no game code', 'run-scripts.mjs', ['test', '--game', path.join(tmp, 'nothing')], 'pass');

  // ---- browser legs ----
  const good = 'chromium: 15/15 golden replays identical\nwebkit: 15/15 golden replays identical\n  2 passed (3.1s)\n';
  expectExit('browser legs: both 15/15', 'check-browser-legs.mjs', [write(path.join(tmp, 'legs-ok.log'), good)], 'pass');
  expectExit('browser legs: WebKit missing', 'check-browser-legs.mjs', [write(path.join(tmp, 'legs-nowk.log'), 'chromium: 15/15 golden replays identical\n')], 'fail', { match: /webkit/ });
  expectExit('browser legs: one replay diverged', 'check-browser-legs.mjs', [write(path.join(tmp, 'legs-bad.log'), good.replace('webkit: 15/15', 'webkit: 14/15'))], 'fail');

  // ---- net harness report ----
  const net = { simVersion: 3, bouts: 1000, passed: 1000, desyncs: 0, failures: [], rollbackHistogram: [900, 50, 20, 10, 5, 5, 4, 3, 3], maxPredicted: 8 };
  expectExit('net report: 1,000 bouts, 0 desyncs', 'check-net-report.mjs', [json(path.join(tmp, 'net-ok.json'), net)], 'pass');
  expectExit('net report: one desync', 'check-net-report.mjs', [json(path.join(tmp, 'net-desync.json'), { ...net, desyncs: 1, passed: 999 })], 'fail');
  expectExit('net report: only 999 bouts', 'check-net-report.mjs', [json(path.join(tmp, 'net-short.json'), { ...net, bouts: 999, passed: 999 })], 'fail');
  expectExit('net report: 9-frame rollback', 'check-net-report.mjs', [json(path.join(tmp, 'net-deep.json'), { ...net, rollbackHistogram: [...net.rollbackHistogram, 1] })], 'fail');
  expectExit('net report: mock sim with --require-real-sim', 'check-net-report.mjs', [json(path.join(tmp, 'net-mock.json'), { ...net, simVersion: 'mock-1' }), '--require-real-sim'], 'fail');

  // ---- production hook leak ----
  const dist = (name, files) => { const dir = path.join(tmp, name); for (const [f, c] of Object.entries(files)) write(path.join(dir, f), c); return dir; };
  const html = '<!doctype html><script type="module" src="./assets/index.js"></script><link rel="modulepreload" href="./assets/three-x.js"><canvas></canvas>';
  expectExit('prod hooks: clean build', 'check-prod-hooks.mjs', [dist('clean', { 'index.html': html, 'assets/index.js': 'console.log(1)' })], 'pass');
  expectExit('prod hooks: window.__GAME__ leaked', 'check-prod-hooks.mjs', [dist('leak', { 'index.html': html, 'assets/index.js': 'window.__GAME__={}' })], 'fail');
  expectExit('prod hooks: source map shipped', 'check-prod-hooks.mjs', [dist('map', { 'index.html': html, 'assets/index.js': '1', 'assets/index.js.map': '{}' })], 'fail');

  // ---- download budget ----
  const rnd = (n) => crypto.randomBytes(n); // incompressible
  expectExit('bundle: small build', 'bundle-report.mjs', [dist('small', { 'index.html': html, 'assets/index.js': 'import"./chunk.js";console.log(1)', 'assets/chunk.js': 'export{}', 'assets/three-x.js': 'x'.repeat(5000) }), '--out', path.join(tmp, 'r1')], 'pass');
  const big = dist('big', { 'index.html': html + '<link rel="stylesheet" href="./assets/a.css">', 'assets/index.js': 'console.log(1)', 'assets/three-x.js': '1', 'assets/a.css': 'body{background:url(./bg.webp)}' });
  fs.writeFileSync(path.join(big, 'assets/bg.webp'), rnd(4.5 * 1048576));
  expectExit('bundle: 4.5 MB texture on first load', 'bundle-report.mjs', [big, '--out', path.join(tmp, 'r2')], 'fail', { match: /initial download/ });
  const lazyBig = dist('lazybig', { 'index.html': html, 'assets/index.js': 'import("./later.js")', 'assets/three-x.js': '1', 'assets/later.js': 'export{}' });
  fs.writeFileSync(path.join(lazyBig, 'assets/arena-late.glb'), rnd(4.5 * 1048576));
  expectExit('bundle: big asset that is never loaded up front', 'bundle-report.mjs', [lazyBig, '--out', path.join(tmp, 'r3')], 'pass');
  const fatJs = dist('fatjs', { 'index.html': html, 'assets/three-x.js': '1' });
  fs.writeFileSync(path.join(fatJs, 'assets/index.js'), `const b="${rnd(420 * 1024).toString('base64')}";`);
  expectExit('bundle: app JS over 350 KB gz', 'bundle-report.mjs', [fatJs, '--out', path.join(tmp, 'r4')], 'fail', { match: /app JS/ });

  // ---- licences ----
  const lg = path.join(tmp, 'lic/games/x');
  write(path.join(lg, 'assets/models/hand.glb'), 'glb');
  write(path.join(lg, 'assets/models/NOTES.md'), 'notes are not shippable');
  const entry = { id: 'hand', path: 'games/x/assets/models/hand.glb', source: 'original', author: 'local session', license: 'project' };
  json(path.join(lg, 'assets/asset-manifest.json'), { assets: [entry] });
  expectExit('licences: every asset listed and licensed', 'check-licences.mjs', ['--game', lg, '--out', path.join(tmp, 'r5')], 'pass');
  json(path.join(lg, 'assets/asset-manifest.json'), { assets: [{ ...entry, license: 'CC-BY-NC-4.0' }] });
  expectExit('licences: non-commercial licence', 'check-licences.mjs', ['--game', lg, '--out', path.join(tmp, 'r5')], 'fail', { match: /allowlist/ });
  json(path.join(lg, 'assets/asset-manifest.json'), { assets: [{ ...entry, license: 'CC-BY-4.0' }] });
  expectExit('licences: CC-BY without attribution', 'check-licences.mjs', ['--game', lg, '--out', path.join(tmp, 'r5')], 'fail', { match: /attribution/ });
  json(path.join(lg, 'assets/asset-manifest.json'), { assets: [entry] });
  write(path.join(lg, 'assets/textures/mystery.png'), 'png');
  expectExit('licences: asset file with no manifest entry', 'check-licences.mjs', ['--game', lg, '--out', path.join(tmp, 'r5')], 'fail', { match: /mystery\.png/ });

  // ---- release config ----
  const rg = path.join(tmp, 'rel/games/thumb-war');
  const wf = path.join(tmp, 'rel/.github/workflows');
  const copy = () => {
    fs.rmSync(path.join(tmp, 'rel'), { recursive: true, force: true });
    fs.cpSync(path.join(defaultGameDir, 'infra'), path.join(rg, 'infra'), { recursive: true });
    fs.mkdirSync(wf, { recursive: true });
    fs.copyFileSync(path.resolve(defaultGameDir, '../../.github/workflows/thumb-war.yml'), path.join(wf, 'thumb-war.yml'));
  };
  const rc = (label, want, mutate, match) => { copy(); mutate?.(); expectExit(label, 'check-release-config.mjs', ['--game', rg], want, { match }); };
  rc('release config: as committed', 'pass');
  rc('release config: account_id committed', 'fail', () => fs.appendFileSync(path.join(rg, 'infra/wrangler.toml'), '\naccount_id = "0123456789abcdef0123456789abcdef"\n'), /account_id/);
  rc('release config: deploy job without the D5 guard', 'fail', () => {
    const f = path.join(rg, 'infra/workflows/thumb-war-preview.yml');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace("vars.THUMB_WAR_DEPLOY == 'enabled' &&", ''));
  }, /guard/);
  rc('release config: active workflow deploys on push', 'fail', () => fs.appendFileSync(path.join(wf, 'thumb-war.yml'), "\n  sneaky:\n    runs-on: ubuntu-latest\n    steps:\n      - run: npx wrangler deploy --config infra/wrangler.toml\n"), /D5|guard/);
  rc('release config: production triggered on push', 'fail', () => {
    const f = path.join(rg, 'infra/workflows/thumb-war-production.yml');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('on:\n  workflow_dispatch:', 'on:\n  push:\n    branches: [main]\n  workflow_dispatch:'));
  }, /manual/);
  rc('release config: pull_request_target', 'fail', () => fs.appendFileSync(path.join(wf, 'thumb-war.yml'), '\n# on: pull_request_target\n'), /pull_request_target/);
  rc('release config: untrusted input interpolated into shell', 'fail', () => {
    const f = path.join(rg, 'infra/workflows/thumb-war-production.yml');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('--message "$TAG"', '--message "${{ inputs.tag }}"'));
  }, /untrusted/);
  rc('release config: .dev.vars in the tree', 'fail', () => write(path.join(rg, 'apps/server/.dev.vars'), 'ROOM_SECRET=x'), /\.dev\.vars/);
}

if (!args['no-browser']) {
  // A fake "test build": WebGL2 page with the same hook/flow surface as apps/client, drawing a known load.
  const fixture = (name, { draws, tris, hooks = true, blank = false, spinMs = 0 }) => {
    const dir = path.join(tmp, name);
    write(path.join(dir, 'index.html'), `<!doctype html><meta charset=utf-8><title>fixture</title>
<style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style>
<canvas id=scene></canvas><div id=ui><button data-action=vsai>vs</button><button data-action=start-ai>go</button></div>
<script type=module src=./main.js></script>`);
    // external script, like a Vite build: the production CSP (script-src 'self') blocks inline code
    write(path.join(dir, 'main.js'), `
const c=document.getElementById('scene'); c.width=640; c.height=400;
const gl=c.getContext('webgl2');
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o};
const p=gl.createProgram();
gl.attachShader(p,sh(gl.VERTEX_SHADER,'#version 300 es\\nin vec2 a;void main(){gl_Position=vec4(a*0.001,0.,1.);}'));
gl.attachShader(p,sh(gl.FRAGMENT_SHADER,'#version 300 es\\nprecision mediump float;out vec4 o;void main(){o=vec4(1.);}'));
gl.linkProgram(p); gl.useProgram(p);
const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(${tris}*6),gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,1024,1024); // 4 MiB
let flow='menu', frame=0;
document.querySelector('[data-action=start-ai]').onclick=()=>{flow='fight'};
${hooks ? "window.__GAME__={getState:()=>({flow,frame}),renderer:()=>({calls:0,triangles:0})};" : ''}
function loop(){frame++;${spinMs ? `const until=performance.now()+${spinMs};while(performance.now()<until){}` : ''}
  ${blank ? 'gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);' : `gl.enable(gl.SCISSOR_TEST);
  for(let i=0;i<4;i++){gl.scissor(i*160,0,160,400);gl.clearColor(i*0.25,0.5,1-i*0.25,1);gl.clear(gl.COLOR_BUFFER_BIT);}
  gl.disable(gl.SCISSOR_TEST);`}
  for(let i=0;i<${draws};i++) gl.drawArrays(gl.TRIANGLES,0,${tris}*3);
  requestAnimationFrame(loop);}
requestAnimationFrame(loop);
`);
    return dir;
  };
  const okDir = fixture('fx-ok', { draws: 10, tris: 1000 });
  const r = expectExit('perf: 10 draws × 1,000 tris, 4 MiB texture', 'perf-capture.mjs', [okDir, '--out', path.join(tmp, 'p1'), '--seconds', '2', '--enforce', '--game', defaultGameDir], 'pass');
  try { // the instrumentation must measure exactly what was drawn
    const rep = JSON.parse(fs.readFileSync(path.join(tmp, 'p1/perf-report.json'), 'utf8')).passes.budget;
    const exact = rep.drawCalls.p50 === 10 && rep.trianglesLargestPass.p50 === 10000 && rep.memory.textureBytes === 4 * 1048576;
    record({ label: `perf instrumentation is exact (draws ${rep.drawCalls.p50}, tris ${rep.trianglesLargestPass.p50}, tex ${rep.memory.textureBytes} B)`, want: 'pass', got: exact ? 'pass' : 'fail', ok: exact });
  } catch (e) { record({ label: 'perf instrumentation report readable', want: 'pass', got: 'fail', ok: false }); void r; }
  expectExit('perf: 100 draw calls, enforced', 'perf-capture.mjs', [fixture('fx-draws', { draws: 100, tris: 10 }), '--out', path.join(tmp, 'p2'), '--seconds', '2', '--enforce', '--game', defaultGameDir], 'fail', { match: /draw calls/ });
  expectExit('perf: 100 draw calls, report-only mode', 'perf-capture.mjs', [path.join(tmp, 'fx-draws'), '--out', path.join(tmp, 'p3'), '--seconds', '2', '--game', defaultGameDir], 'pass', { match: /report-only/ });
  expectExit('perf: 80k triangles, enforced', 'perf-capture.mjs', [fixture('fx-tris', { draws: 2, tris: 40000 }), '--out', path.join(tmp, 'p4'), '--seconds', '2', '--enforce', '--game', defaultGameDir], 'fail', { match: /triangles/ });
  expectExit('perf: 600 ms frames (catastrophic slowdown)', 'perf-capture.mjs', [fixture('fx-slow', { draws: 1, tris: 1, spinMs: 600 }), '--out', path.join(tmp, 'p6'), '--seconds', '2', '--game', defaultGameDir], 'fail', { match: /frame time p50/ });
  expectExit('perf: production build (no hooks)', 'perf-capture.mjs', [fixture('fx-nohooks', { draws: 1, tris: 1, hooks: false }), '--out', path.join(tmp, 'p5'), '--seconds', '2', '--game', defaultGameDir], 'fail', { match: /__GAME__/ });

  // smoke: served locally with the real infra/static/_headers
  const prod = fixture('smoke-ok', { draws: 1, tris: 1, hooks: false });
  fs.copyFileSync(path.join(defaultGameDir, 'infra/static/_headers'), path.join(prod, '_headers'));
  json(path.join(prod, 'version.json'), { sha: 'abc123' });
  expectExit('smoke: good build, right version', 'smoke.mjs', ['--serve', prod, '--expect-sha', 'abc123', '--out', path.join(tmp, 's1'), '--game', defaultGameDir], 'pass');
  expectExit('smoke: wrong version live', 'smoke.mjs', ['--serve', prod, '--expect-sha', 'def456', '--out', path.join(tmp, 's2'), '--game', defaultGameDir], 'fail', { match: /version/ });
  const leaky = fixture('smoke-leak', { draws: 1, tris: 1, hooks: true });
  fs.copyFileSync(path.join(defaultGameDir, 'infra/static/_headers'), path.join(leaky, '_headers'));
  expectExit('smoke: test hooks live', 'smoke.mjs', ['--serve', leaky, '--out', path.join(tmp, 's3'), '--game', defaultGameDir], 'fail', { match: /__GAME__/ });
  const blank = fixture('smoke-blank', { draws: 0, tris: 1, hooks: false, blank: true });
  fs.copyFileSync(path.join(defaultGameDir, 'infra/static/_headers'), path.join(blank, '_headers'));
  expectExit('smoke: blank canvas', 'smoke.mjs', ['--serve', blank, '--out', path.join(tmp, 's4'), '--game', defaultGameDir], 'fail', { match: /blank/ });
  expectExit('smoke: security headers missing', 'smoke.mjs', ['--serve', fixture('smoke-nohdr', { draws: 1, tris: 1, hooks: false }), '--out', path.join(tmp, 's5'), '--game', defaultGameDir], 'fail', { match: /header/ });
}

const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} self-test cases behaved as expected`);
if (!args.keep) fs.rmSync(tmp, { recursive: true, force: true }); else console.log(`fixtures kept in ${tmp}`);
process.exit(bad.length ? 1 : 0);
