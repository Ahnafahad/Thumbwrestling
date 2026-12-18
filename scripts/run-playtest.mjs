#!/usr/bin/env node
// Runs a game's full playtest and files the evidence under studio/reports/<game>/.
//   node scripts/run-playtest.mjs <game-dir> [--skip-unit]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.resolve(process.argv[2] ?? '.');
if (!fs.existsSync(path.join(dir, 'playwright.config.ts'))) { console.error(`no playwright.config.ts in ${dir}`); process.exit(2); }
const name = path.basename(dir);
const run = (cmd, a) => {
  const r = spawnSync(cmd, a, { cwd: dir, stdio: 'inherit', env: { ...process.env, FORCE_COLOR: '0' } });
  return r.status ?? 1;
};
if (!fs.existsSync(path.join(dir, 'node_modules'))) run('npm', ['install', '--no-audit', '--no-fund']);
const steps = {};
if (!process.argv.includes('--skip-unit')) {
  steps.typecheck = run('npm', ['run', 'typecheck']);
  steps.unit = run('npm', ['test']);
}
steps.build = run('npm', ['run', 'build']);
steps.playtest = run('npm', ['run', 'playtest']);

const out = path.join(root, 'studio/reports', name);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'screenshots'), { recursive: true });
const results = path.join(dir, 'reports/playtest-results.json');
const tests = [];
if (fs.existsSync(results)) {
  const json = JSON.parse(fs.readFileSync(results, 'utf8'));
  const walk = (suite) => {
    for (const s of suite.specs ?? []) for (const t of s.tests) {
      const r = t.results.at(-1);
      tests.push({ title: s.title, project: t.projectName, status: r?.status ?? 'skipped', durationMs: r?.duration, annotations: t.annotations });
      for (const a of r?.attachments ?? []) if (a.path && a.contentType === 'image/png' && fs.existsSync(a.path)) {
        const file = `${t.projectName}-${path.basename(a.path).replace(/-[0-9a-f]{40}/, '')}`;
        fs.copyFileSync(a.path, path.join(out, 'screenshots', file));
      }
    }
    for (const c of suite.suites ?? []) walk(c);
  };
  for (const s of json.suites) walk(s);
}
const report = {
  game: name, date: new Date().toISOString(), steps,
  passed: Object.values(steps).every((v) => v === 0) && tests.every((t) => t.status === 'passed' || t.status === 'skipped'),
  tests, screenshots: fs.readdirSync(path.join(out, 'screenshots')),
};
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${report.passed ? 'PASS' : 'FAIL'} — report: ${path.relative(root, out)}/report.json (${report.screenshots.length} screenshots)`);
process.exit(report.passed ? 0 : 1);
