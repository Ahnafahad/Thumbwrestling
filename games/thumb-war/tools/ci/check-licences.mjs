// Licence gate (release-game skill, assets/LICENSES.md): nothing unlicensed ships.
//  1. assets/asset-manifest.json: every entry has id, path (that exists), source, author and an allowed licence;
//     derived assets name their base licence; CC-BY needs attribution; ids are unique.
//  2. Every shippable file under assets/ (models, textures, audio, fonts) has a manifest entry.
//  3. npm packages that ship in apps/client (production dependency tree from package-lock.json) carry a
//     licence from the allowlist.
// A game with no manifest yet passes part 1–2 with a notice (nothing is bundled from assets/ yet).
//   node tools/ci/check-licences.mjs [--game <dir>] [--manifest <file>] [--out reports/ci]
import fs from 'node:fs';
import path from 'node:path';
import { Gate, defaultGameDir, parseArgs, readJson, walk, writeReport } from './lib.mjs';

const args = parseArgs();
const gameDir = path.resolve(args.game ?? defaultGameDir);
const manifestPath = path.resolve(args.manifest ?? path.join(gameDir, 'assets/asset-manifest.json'));
const outDir = args.out ?? 'reports/ci';
const gate = new Gate('licences');

const ASSET_OK = /^(project|original|CC0-1\.0|CC-BY-(3\.0|4\.0)|MIT|OFL-1\.1|Apache-2\.0|BSD-(2|3)-Clause|Unlicense|0BSD|ISC)$/i;
const ASSET_ATTRIB = /^CC-BY-/i;
const NPM_OK = /^(MIT|ISC|BSD-2-Clause|BSD-3-Clause|0BSD|Apache-2\.0|OFL-1\.1|CC0-1\.0|Unlicense|BlueOak-1\.0\.0|CC-BY-4\.0|Python-2\.0|Zlib)$/i;
const SHIPPABLE = /\.(glb|gltf|bin|png|jpe?g|webp|avif|ktx2|basis|hdr|exr|ogg|mp3|wav|webm|opus|m4a|flac|woff2?|ttf|otf)$/i;
const repoRoot = path.resolve(gameDir, '../..');

// ---- 1 + 2: asset manifest ----
const assetReport = { manifest: path.relative(repoRoot, manifestPath), entries: 0, uncovered: [] };
const assetsDir = path.join(gameDir, 'assets');
const assetFiles = walk(assetsDir, (f) => SHIPPABLE.test(f)).map((f) => path.relative(repoRoot, f).split(path.sep).join('/'));
if (!fs.existsSync(manifestPath)) {
  if (assetFiles.length) gate.fail(`${assetFiles.length} asset file(s) under assets/ but no ${assetReport.manifest}`);
  else console.log(`notice: no ${assetReport.manifest} and no shippable files in assets/ — nothing to check yet`);
} else {
  let m;
  try { m = readJson(manifestPath); } catch (e) { gate.fail(`manifest is not valid JSON: ${e.message}`); m = { assets: [] }; }
  const entries = Array.isArray(m.assets) ? m.assets : (gate.fail('manifest has no "assets" array'), []);
  assetReport.entries = entries.length;
  const seen = new Set();
  const covered = new Set();
  for (const [i, e] of entries.entries()) {
    const id = e.id ?? `#${i}`;
    const src = typeof e.source === 'object' && e.source ? e.source : { kind: e.source };
    const license = String(e.license ?? src.license ?? '').trim();
    const author = e.author ?? src.creator ?? '';
    gate.check(Boolean(e.id), `entry #${i}: missing id`);
    gate.check(!seen.has(id), `${id}: duplicate id`); seen.add(id);
    gate.check(Boolean(src.kind ?? src.url_or_tool), `${id}: missing source`);
    gate.check(Boolean(String(author).trim()), `${id}: missing author/creator`);
    if (gate.check(Boolean(license), `${id}: missing license`)) gate.check(ASSET_OK.test(license), `${id}: licence "${license}" is not on the allowlist`);
    if (ASSET_ATTRIB.test(license)) gate.check(Boolean(e.attribution ?? src.attribution), `${id}: ${license} requires an attribution field`);
    if (e.base_asset) {
      // a base that is itself a manifest entry inherits that entry's licence; an external base must state its own
      const internal = entries.find((x) => x.id === e.base_asset);
      const baseLicense = String(e.base_license ?? internal?.license ?? internal?.source?.license ?? '');
      gate.check(ASSET_OK.test(baseLicense), `${id}: derived from "${e.base_asset}" but its base licence ("${baseLicense}") is missing or not allowed`);
    }
    if (gate.check(Boolean(e.path), `${id}: missing path`)) {
      const cands = [path.resolve(repoRoot, e.path), path.resolve(gameDir, e.path), path.resolve(path.dirname(manifestPath), e.path)];
      const hit = cands.find((p) => fs.existsSync(p));
      if (gate.check(Boolean(hit), `${id}: path ${e.path} does not exist`)) covered.add(path.relative(repoRoot, hit).split(path.sep).join('/'));
    }
  }
  assetReport.uncovered = assetFiles.filter((f) => !covered.has(f));
  for (const f of assetReport.uncovered) gate.fail(`${f}: shippable asset with no manifest entry`);
}

// ---- 3: npm production dependencies of the client ----
const npmReport = { checked: 0, packages: [] };
const lockPath = path.join(gameDir, 'package-lock.json');
const clientPkgPath = path.join(gameDir, 'apps/client/package.json');
if (fs.existsSync(lockPath) && fs.existsSync(clientPkgPath)) {
  const lock = readJson(lockPath).packages ?? {};
  const resolve = (from, name) => {
    for (let dir = from; ; dir = path.posix.dirname(dir)) {
      const key = (dir === '.' || dir === '' ? '' : dir + '/') + 'node_modules/' + name;
      if (lock[key]) return key;
      if (dir === '.' || dir === '' || dir === '/') return null;
    }
  };
  const seen = new Set();
  const visit = (key) => {
    if (!key || seen.has(key)) return;
    seen.add(key);
    let entry = lock[key];
    if (entry?.link) { key = entry.resolved; entry = lock[key]; if (!entry || seen.has(key)) return; seen.add(key); }
    const isWorkspace = !key.includes('node_modules/');
    if (!isWorkspace) {
      const name = key.slice(key.lastIndexOf('node_modules/') + 13);
      const license = typeof entry.license === 'string' ? entry.license : entry.license?.type ?? '';
      // SPDX expressions: "(MIT OR Apache-2.0)" passes if any alternative is allowed; AND needs all
      const parts = license.replace(/[()]/g, '').split(/\s+(OR|AND)\s+/);
      const ok = license.includes(' AND ') ? parts.filter((p) => p !== 'AND').every((p) => NPM_OK.test(p)) : parts.some((p) => NPM_OK.test(p));
      npmReport.packages.push({ name, version: entry.version, license: license || '(none)', ok });
      gate.check(ok, `npm ${name}@${entry.version}: licence "${license || 'none'}" is not on the allowlist`);
    }
    for (const dep of Object.keys({ ...(entry.dependencies ?? {}), ...(entry.optionalDependencies ?? {}) })) visit(resolve(key, dep));
  };
  visit('apps/client');
  npmReport.checked = npmReport.packages.length;
  console.log(`npm: ${npmReport.checked} shipped package(s) checked: ${npmReport.packages.map((p) => `${p.name} (${p.license})`).join(', ')}`);
} else {
  console.log('notice: no package-lock.json or apps/client yet — npm licence check skipped');
}

const md = ['### Thumb War licences', '',
  `Asset manifest: \`${assetReport.manifest}\` — ${assetReport.entries} entr${assetReport.entries === 1 ? 'y' : 'ies'}, ${assetReport.uncovered.length} uncovered file(s).`,
  `Shipped npm packages: ${npmReport.checked} — ${npmReport.packages.filter((p) => !p.ok).length} not allowed.`,
  ...(gate.failures.length ? ['', ...gate.failures.map((f) => `- ✗ ${f}`)] : [])].join('\n');
writeReport(outDir, 'licence-report', { assets: assetReport, npm: npmReport, failures: gate.failures }, md);
gate.finish();
