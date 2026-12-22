// Discovers which Thumb War workspaces and scripts exist, so one workflow works before and after each
// branch (sim, client, net/server) merges. Prints JSON; inside GitHub Actions also writes step outputs.
//   node tools/ci/discover.mjs [--game <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { defaultGameDir, parseArgs, readJson, resolveWorkspaces } from './lib.mjs';

/** Script names the §16.3 lossy-network harness may use in packages/net (first match wins). */
export const NET_HARNESS_SCRIPTS = ['harness:lossy', 'test:lossy', 'test:net', 'harness'];

const UNIT_SCRIPTS = ['typecheck', 'test'];
const BROWSER_DEPS = ['playwright', '@playwright/test', 'playwright-core'];

/** Glob strings from the root vitest config's `include: [...]` (best effort; [] if none). */
function rootVitestIncludes(gameDir) {
  for (const f of ['vitest.config.ts', 'vitest.config.mts', 'vitest.config.js', 'vitest.config.mjs']) {
    const p = path.join(gameDir, f);
    if (!fs.existsSync(p)) continue;
    const m = fs.readFileSync(p, 'utf8').match(/include\s*:\s*\[([^\]]*)\]/);
    return m ? [...m[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map((x) => x[1]) : [];
  }
  return [];
}
const globToRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '(?:.*/)?'));

/**
 * True when the root's own `script` already runs this workspace's `script`, so running it again per workspace would
 * only duplicate work: either the root script names the workspace with -w/--workspace (e.g. "vitest run && npm test
 * -w @thumb-war/input"), or the workspace script is "cd ../.. && vitest run <path>" and <path> is inside the root
 * vitest include globs (the root `vitest run` already collects those files).
 */
export function coveredByRoot(rootScripts, w, script, includes) {
  const r = rootScripts[script];
  if (!r || !w.scripts[script]) return false;
  const named = [...r.matchAll(/(?:-w|--workspace)(?:=|\s+)(\S+)/g)].map((m) => m[1].replace(/['"]/g, ''));
  if (named.some((n) => n === w.name || n === w.dir || n === `./${w.dir}`)) return true;
  if (script === 'test' && /\bvitest run\b/.test(r)) {
    const m = w.scripts.test.match(/^cd \.\.\/\.\.\s*&&\s*vitest run\s+(\S+)\s*$/);
    if (m) return includes.some((g) => globToRe(g).test(m[1].replace(/\/$/, '') + '/x.test.ts'));
  }
  return false;
}

export function discover(gameDir) {
  const rootPkgPath = path.join(gameDir, 'package.json');
  if (!fs.existsSync(rootPkgPath)) {
    return { hasGame: false, reason: `${rootPkgPath} not found (no Thumb War code merged yet)` };
  }
  const root = readJson(rootPkgPath);
  const workspaces = resolveWorkspaces(gameDir, Array.isArray(root.workspaces) ? root.workspaces : root.workspaces?.packages ?? []);
  const ws = (dir) => workspaces.find((w) => w.dir === dir);
  const rootScripts = root.scripts ?? {};
  const net = ws('packages/net');
  const client = ws('apps/client');
  const server = ws('apps/server');
  const includes = rootVitestIncludes(gameDir);
  const needsBrowser = (w) => w.deps.some((d) => BROWSER_DEPS.includes(d)) || Object.values(w.scripts).some((v) => /playwright/.test(v));
  // one parallel CI job per target: the root (if it has typecheck/test) + each workspace with a script the root doesn't already run
  const unitTargets = [];
  if (UNIT_SCRIPTS.some((k) => rootScripts[k])) unitTargets.push({ id: 'root', label: '(root)', browser: Boolean(rootScripts.test && /playwright/.test(rootScripts.test)) });
  const covered = {};
  for (const w of workspaces) {
    const own = UNIT_SCRIPTS.filter((k) => w.scripts[k] && !coveredByRoot(rootScripts, w, k, includes));
    const cov = UNIT_SCRIPTS.filter((k) => w.scripts[k] && coveredByRoot(rootScripts, w, k, includes));
    if (cov.length) covered[w.dir] = cov;
    if (own.length) unitTargets.push({ id: w.dir, label: w.dir, browser: needsBrowser(w) });
  }
  const browserTargets = workspaces.filter((w) => w.scripts['test:browser']).map((w) => ({ id: w.dir, label: w.dir }));
  const netHarness = net ? NET_HARNESS_SCRIPTS.find((s) => net.scripts[s]) ?? (rootScripts['test:net'] ? 'root:test:net' : null) : null;
  return {
    hasGame: true,
    lockfile: fs.existsSync(path.join(gameDir, 'package-lock.json')),
    rootScripts: Object.keys(rootScripts),
    workspaces: workspaces.map((w) => ({ dir: w.dir, name: w.name, scripts: Object.keys(w.scripts) })),
    unitTargets,
    browserTargets,
    coveredByRoot: covered,
    has: {
      sim: Boolean(ws('packages/sim')),
      input: Boolean(ws('packages/input')),
      bots: Boolean(ws('packages/bots')),
      net: Boolean(net),
      client: Boolean(client),
      server: Boolean(server),
      golden: fs.existsSync(path.join(gameDir, 'tests/golden')),
    },
    browserDeterminism: Boolean(rootScripts['test:browser']),
    netHarness,
    clientBuild: Boolean(client?.scripts.build),
    clientBuildTest: Boolean(client?.scripts['build:test']),
    clientPlaytest: Boolean(client?.scripts.playtest),
    assetManifest: fs.existsSync(path.join(gameDir, 'assets/asset-manifest.json')),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs();
  const gameDir = path.resolve(args.game ?? defaultGameDir);
  const d = discover(gameDir);
  console.log(JSON.stringify(d, null, 2));
  if (process.env.GITHUB_OUTPUT) {
    const b = (v) => (v ? 'true' : 'false');
    const lines = [
      `has_game=${b(d.hasGame)}`,
      `lockfile=${b(d.lockfile)}`,
      `has_sim=${b(d.has?.sim)}`,
      `has_net=${b(d.has?.net)}`,
      `has_client=${b(d.has?.client)}`,
      `has_server=${b(d.has?.server)}`,
      `has_golden=${b(d.has?.golden)}`,
      `balance=${b(d.rootScripts?.includes('balance'))}`,
      `browser_determinism=${b(d.browserDeterminism)}`,
      `net_harness=${d.netHarness ?? ''}`,
      `client_build=${b(d.clientBuild)}`,
      `client_build_test=${b(d.clientBuildTest)}`,
      `client_playtest=${b(d.clientPlaytest)}`,
      `asset_manifest=${b(d.assetManifest)}`,
      `workspaces=${JSON.stringify((d.workspaces ?? []).map((w) => w.dir))}`,
      `unit_targets=${JSON.stringify(d.unitTargets ?? [])}`,
      `browser_targets=${JSON.stringify(d.browserTargets ?? [])}`,
    ];
    fs.appendFileSync(process.env.GITHUB_OUTPUT, lines.join('\n') + '\n');
  }
}
