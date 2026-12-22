// Runs an npm script at the Thumb War root (if defined) and in every workspace that defines it, keeps going
// after a failure so one broken workspace doesn't hide another, and fails if any run failed or none ran.
//   node tools/ci/run-scripts.mjs <script> [--game <dir>] [--only root,packages/sim,apps/client] [--allow-none]
// A workspace whose script the root script already runs (discover.mjs coveredByRoot) is skipped, not repeated.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { Gate, defaultGameDir, parseArgs } from './lib.mjs';
import { discover } from './discover.mjs';

const args = parseArgs();
const script = args._[0];
if (!script) { console.error('usage: run-scripts.mjs <script> [--game dir] [--only a,b] [--allow-none]'); process.exit(2); }
const gameDir = path.resolve(args.game ?? defaultGameDir);
const only = args.only ? String(args.only).split(',') : null;
const gate = new Gate(`npm run ${script}`);
const d = discover(gameDir);
if (!d.hasGame) { console.log(`skip: ${d.reason}`); process.exit(0); }

const runs = [];
const wantRoot = !only || only.includes('root');
if (wantRoot && d.rootScripts.includes(script)) runs.push({ label: '(root)', cmd: ['run', script] });
for (const w of d.workspaces) {
  if (only && !only.includes(w.dir)) continue;
  if (!w.scripts.includes(script)) continue;
  // the root script already runs this one (npm -w or a root-level vitest include): don't run it twice
  if (d.coveredByRoot[w.dir]?.includes(script)) { console.log(`= ${w.dir}: "${script}" is run by the root script`); continue; }
  runs.push({ label: w.dir, cmd: ['run', script, '-w', w.dir] });
}
if (!runs.length && !args['allow-none']) gate.fail(`no root or workspace script named "${script}" — a gate with nothing to run is not a pass`);

const results = [];
for (const r of runs) {
  console.log(`\n▶ ${r.label}: npm ${r.cmd.join(' ')}`);
  const t0 = Date.now();
  const res = spawnSync('npm', r.cmd, { cwd: gameDir, stdio: 'inherit', env: process.env });
  const ok = res.status === 0;
  results.push({ ...r, ok, seconds: Math.round((Date.now() - t0) / 100) / 10 });
  gate.check(ok, `${r.label}: npm ${r.cmd.join(' ')} exited ${res.status ?? res.signal}`);
}
console.log('\n' + results.map((r) => `${r.ok ? '✓' : '✗'} ${r.label.padEnd(16)} ${r.seconds}s`).join('\n'));
gate.finish();
