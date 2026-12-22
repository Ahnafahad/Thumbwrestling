// Bundle size report per chunk + download budget gate (bible §15.1, ART_DIRECTION §12).
// "Initial download" = everything reachable from index.html before any dynamic import(): scripts, stylesheets,
// modulepreloads, icons/manifest, static JS imports, CSS url()s, and any built asset whose file name appears as
// a string in an initial chunk (models/textures/audio fetched at boot). This over-counts (e.g. every font subset)
// rather than under-counts. Gzip level 9 is measured; brotli is reported for information.
//   node tools/ci/bundle-report.mjs <dist-dir> [--out reports/ci]
import fs from 'node:fs';
import path from 'node:path';
import { Gate, budgets, kb, mb, parseArgs, sizes, walk, writeReport } from './lib.mjs';

const args = parseArgs();
const dist = args._[0];
const outDir = args.out ?? 'reports/ci';
const B = budgets().download;
const gate = new Gate('download budget');
if (!dist || !fs.existsSync(path.join(dist, 'index.html'))) { gate.fail(`no index.html in ${dist}`); gate.finish(); }

const all = walk(dist).map((f) => path.relative(dist, f).split(path.sep).join('/'));
const byBase = new Map(all.map((f) => [path.posix.basename(f), f]));
const resolveRef = (from, ref) => {
  if (!ref || /^(data:|https?:|\/\/|#|mailto:)/.test(ref)) return null;
  const clean = ref.split(/[?#]/)[0];
  const rel = clean.startsWith('/') ? clean.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(from), clean));
  return all.includes(rel) ? rel : byBase.get(path.posix.basename(clean)) ?? null;
};

const initial = new Set(['index.html']);
const queue = ['index.html'];
const lazy = new Set();
const add = (f) => { if (f && !initial.has(f)) { initial.add(f); queue.push(f); } };
while (queue.length) {
  const f = queue.shift();
  const text = /\.(html|m?js|css|webmanifest|json)$/.test(f) ? fs.readFileSync(path.join(dist, f), 'utf8') : '';
  if (f.endsWith('.html')) {
    for (const m of text.matchAll(/<(?:script|link|img|source)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) add(resolveRef(f, m[1]));
  } else if (/\.m?js$/.test(f)) {
    for (const m of text.matchAll(/import\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g)) { const r = resolveRef(f, m[1]); if (r) lazy.add(r); }
    for (const m of text.matchAll(/(?:\bimport|\bexport)\s*(?:[\w$*{}\s,]+?\bfrom\s*)?["']([^"']+\.m?js)["']/g)) add(resolveRef(f, m[1]));
    // asset URLs baked into initial code (new URL(..., import.meta.url) or "assets/x.glb" strings)
    for (const other of all) {
      if (initial.has(other) || lazy.has(other) || /\.(m?js|html|css)$/.test(other)) continue;
      if (text.includes(path.posix.basename(other))) add(other);
    }
  } else if (f.endsWith('.css')) {
    for (const m of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) add(resolveRef(f, m[1]));
  } else if (f.endsWith('.webmanifest')) {
    try { for (const i of JSON.parse(text).icons ?? []) add(resolveRef(f, i.src)); } catch { gate.warn(`${f}: not valid JSON`); }
  }
}
for (const f of initial) lazy.delete(f);

const rows = all.map((f) => ({ file: f, ...sizes(path.join(dist, f)), initial: initial.has(f), lazy: lazy.has(f) }))
  .sort((a, b) => b.gz - a.gz);
const sum = (xs, k) => xs.reduce((s, r) => s + r[k], 0);
const initialRows = rows.filter((r) => r.initial);
const initialJs = initialRows.filter((r) => /\.m?js$/.test(r.file));
const threeRows = initialJs.filter((r) => path.posix.basename(r.file).includes(B.threeChunkPattern));
const appJs = initialJs.filter((r) => !threeRows.includes(r));
const totals = {
  allGz: sum(rows, 'gz'), initialGz: sum(initialRows, 'gz'), initialBr: sum(initialRows, 'br'),
  initialJsGz: sum(initialJs, 'gz'), appJsGz: sum(appJs, 'gz'), threeGz: sum(threeRows, 'gz'),
};

gate.check(totals.initialGz <= B.initialGzBytes, `initial download ${mb(totals.initialGz)} gz exceeds ${mb(B.initialGzBytes)}`);
gate.check(totals.appJsGz <= B.appJsGzBytes, `app JS ${kb(totals.appJsGz)} gz (excluding three.js) exceeds ${kb(B.appJsGzBytes)}`);
if (!threeRows.length) gate.warn(`no initial chunk matching "${B.threeChunkPattern}" — three.js is counted as app JS or is lazy`);

const md = [
  '### Thumb War bundle report',
  '',
  `| | gz | budget |`, `|---|---:|---:|`,
  `| Initial download | ${mb(totals.initialGz)} | ${mb(B.initialGzBytes)} |`,
  `| App JS (excl. three.js) | ${kb(totals.appJsGz)} | ${kb(B.appJsGzBytes)} |`,
  `| three.js chunk | ${kb(totals.threeGz)} | — |`,
  `| Everything in dist | ${mb(totals.allGz)} | — |`,
  '',
  '| File | raw | gz | br | load |', '|---|---:|---:|---:|---|',
  ...rows.map((r) => `| ${r.file} | ${kb(r.raw)} | ${kb(r.gz)} | ${kb(r.br)} | ${r.initial ? 'initial' : r.lazy ? 'lazy' : 'unreferenced'} |`),
].join('\n');
writeReport(outDir, 'bundle-report', { dist, budgets: B, totals, files: rows }, md);
console.log(md.split('\n').slice(0, 9).join('\n'));
gate.finish();
