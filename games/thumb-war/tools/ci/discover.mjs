// Discovers which Thumb War workspaces and scripts exist, so one workflow works before and after each
// branch (sim, client, net/server) merges. Prints JSON; inside GitHub Actions also writes step outputs.
//   node tools/ci/discover.mjs [--game <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { defaultGameDir, parseArgs, readJson, resolveWorkspaces } from './lib.mjs';

/** Script names the §16.3 lossy-network harness may use in packages/net (first match wins). */
export const NET_HARNESS_SCRIPTS = ['harness:lossy', 'test:lossy', 'test:net', 'harness'];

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
  const netHarness = net ? NET_HARNESS_SCRIPTS.find((s) => net.scripts[s]) ?? (rootScripts['test:net'] ? 'root:test:net' : null) : null;
  return {
    hasGame: true,
    lockfile: fs.existsSync(path.join(gameDir, 'package-lock.json')),
    rootScripts: Object.keys(rootScripts),
    workspaces: workspaces.map((w) => ({ dir: w.dir, name: w.name, scripts: Object.keys(w.scripts) })),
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
    ];
    fs.appendFileSync(process.env.GITHUB_OUTPUT, lines.join('\n') + '\n');
  }
}
