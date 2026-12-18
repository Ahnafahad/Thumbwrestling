#!/usr/bin/env node
// Create an independent game project from a studio template.
//   node scripts/new-game.mjs <slug> --template <2d-phaser|3d-threejs|…> [--dest games] [--no-install]
// The copy is self-contained (own package.json, own lockfile, own harness copy): it can be moved
// to its own repository with no changes.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opts = {};
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--template' || args[i] === '--dest') opts[args[i]] = args[++i];
  else if (args[i].startsWith('--')) opts[args[i]] = true;
  else positional.push(args[i]);
}
const slug = positional[0];
const opt = (k, d) => opts[k] ?? d;
const template = opt('--template');
const dest = path.resolve(root, opt('--dest', 'games'), slug ?? '');
const templates = fs.readdirSync(path.join(root, 'templates')).filter((t) => fs.existsSync(path.join(root, 'templates', t, 'template.json')));

if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug) || !template) {
  console.error(`usage: node scripts/new-game.mjs <slug> --template <${templates.join('|')}>`);
  process.exit(2);
}
if (!templates.includes(template)) { console.error(`unknown template "${template}". available: ${templates.join(', ')}`); process.exit(2); }
if (fs.existsSync(dest)) { console.error(`${path.relative(root, dest)} already exists`); process.exit(1); }

const skip = new Set(['node_modules', 'dist', 'dist-test', 'reports', 'test-results', 'playwright-report']);
fs.cpSync(path.join(root, 'templates', template), dest, { recursive: true, filter: (p) => !skip.has(path.basename(p)) });
const pkgPath = path.join(dest, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
pkg.name = slug;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
fs.renameSync(path.join(dest, 'template.json'), path.join(dest, 'studio.json'));
const meta = JSON.parse(fs.readFileSync(path.join(dest, 'studio.json'), 'utf8'));
fs.writeFileSync(path.join(dest, 'studio.json'), JSON.stringify({ game: slug, fromTemplate: meta.id, created: new Date().toISOString().slice(0, 10), ...meta, status: 'new' }, null, 2) + '\n');

fs.mkdirSync(path.join(dest, 'docs'), { recursive: true });
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(dest, 'docs/DECISIONS.md'), `# ${slug} — Decision log\n\n| Date | Decision | Options considered | Chosen by |\n|---|---|---|---|\n| ${today} | Template: ${template} | see docs/ENGINE_SELECTION.md | CD |\n`);
fs.writeFileSync(path.join(dest, 'docs/PROJECT_STATUS.md'), `# ${slug} — Project status\n\n- **Stage:** 1 Creative discovery (docs/LIFECYCLE.md)\n- **Last verified:** never — run \`npm run verify\`\n- **Next:** discovery questions (new-game skill), then \`docs/00-GAME-BIBLE.md\`\n`);

// Register in the studio registry (read by the dashboard).
const regPath = path.join(root, 'studio/project-registry/projects.json');
const reg = fs.existsSync(regPath) ? JSON.parse(fs.readFileSync(regPath, 'utf8')) : { projects: [] };
reg.projects = reg.projects.filter((p) => p.slug !== slug);
reg.projects.push({ slug, path: path.relative(root, dest), template, created: today, stage: 'discovery' });
fs.mkdirSync(path.dirname(regPath), { recursive: true });
fs.writeFileSync(regPath, JSON.stringify(reg, null, 2) + '\n');

console.log(`created ${path.relative(root, dest)} from ${template}`);
if (!opts['--no-install']) {
  execSync('npm install --no-audit --no-fund', { cwd: dest, stdio: 'inherit' });
  console.log(`next: cd ${path.relative(root, dest)} && npm run verify`);
}
