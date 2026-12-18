#!/usr/bin/env node
// Idempotent, pinned installer for third-party agent skills.
// Reads scripts/skills-lock.json, fetches each repo at its pinned commit,
// copies the selected skill folders into .claude/skills/<name>/.
//
//   node scripts/install-skills.mjs              # install missing core skills
//   node scripts/install-skills.mjs --force      # reinstall core skills from the pins
//   node scripts/install-skills.mjs --fallback   # also vendor Superpowers + frontend-design (only if the plugins are unavailable)
//   node scripts/install-skills.mjs --specialist # also vendor the wolffe Three.js specialist pack
//   node scripts/install-skills.mjs --heavy-assets # restore large example textures (git-ignored)
//   node scripts/install-skills.mjs --check      # report only: exit 1 if anything is missing
//
// It never runs upstream install scripts; it only copies files.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS = path.join(ROOT, '.claude', 'skills');
const CACHE = path.join(os.homedir(), '.cache', 'studio-skills');
const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'skills-lock.json'), 'utf8'));
const args = new Set(process.argv.slice(2));
const force = args.has('--force');
const check = args.has('--check');
const heavy = args.has('--heavy-assets');

const sources = [...lock.sources];
for (const opt of lock.optional) if (args.has(opt.flag)) sources.push(opt);

function sh(cmd, argv, opts = {}) {
  return execFileSync(cmd, argv, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', ...opts });
}

function fetchRepo(src) {
  const dir = path.join(CACHE, `${src.id}@${src.commit.slice(0, 12)}`);
  if (fs.existsSync(path.join(dir, '.git'))) {
    const head = sh('git', ['-C', dir, 'rev-parse', 'HEAD']).trim();
    if (head === src.commit) return dir;
    fs.rmSync(dir, { recursive: true, force: true });
  }
  fs.mkdirSync(dir, { recursive: true });
  sh('git', ['-C', dir, 'init', '-q']);
  sh('git', ['-C', dir, 'remote', 'add', 'origin', src.repo]);
  sh('git', ['-C', dir, 'fetch', '-q', '--depth', '1', 'origin', src.commit], { timeout: 300000 });
  sh('git', ['-C', dir, 'checkout', '-q', 'FETCH_HEAD']);
  return dir;
}

function expand(repoDir, pattern) {
  // Supports trailing "*" segments only (e.g. skills/*, skills/*/*).
  const parts = pattern.split('/');
  let dirs = [repoDir];
  for (const p of parts) {
    const next = [];
    for (const d of dirs) {
      if (p === '*') {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) next.push(path.join(d, e.name));
      } else if (fs.existsSync(path.join(d, p))) next.push(path.join(d, p));
    }
    dirs = next;
  }
  return dirs.filter((d) => fs.existsSync(path.join(d, 'SKILL.md')));
}

function skillName(dir) {
  const m = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8').match(/^name:\s*["']?([^"'\n]+)/m);
  return (m ? m[1] : path.basename(dir)).trim();
}

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else out.push(path.relative(base, p));
  }
  return out;
}

const report = { installed: [], skipped: [], missing: [], stripped: [] };
const gitignoreLines = [];

for (const src of sources) {
  let repoDir;
  try {
    repoDir = fetchRepo(src);
  } catch (e) {
    console.error(`! ${src.id}: could not fetch ${src.repo}@${src.commit}: ${e.stderr || e.message}`);
    process.exitCode = 1;
    continue;
  }
  for (const pattern of src.include) {
    for (const from of expand(repoDir, pattern)) {
      const upstreamName = skillName(from);
      const name = src.rename?.[path.basename(from)] ?? upstreamName;
      const to = path.join(SKILLS, name);
      const limitKb = heavy ? Infinity : src.strip_files_larger_than_kb ?? Infinity;
      const stripped = walk(from).filter((f) => fs.statSync(path.join(from, f)).size > limitKb * 1024 && !f.endsWith('SKILL.md'));
      for (const f of walk(from).filter((f) => src.strip_files_larger_than_kb && fs.statSync(path.join(from, f)).size > src.strip_files_larger_than_kb * 1024)) {
        gitignoreLines.push(`/.claude/skills/${name}/${f}`);
      }
      if (check) {
        (fs.existsSync(path.join(to, 'SKILL.md')) ? report.skipped : report.missing).push(name);
        continue;
      }
      if (fs.existsSync(to) && !force && !heavy) { report.skipped.push(name); continue; }
      if (!heavy) fs.rmSync(to, { recursive: true, force: true });
      fs.cpSync(from, to, { recursive: true, filter: (p) => !p.split(path.sep).includes('.git') });
      for (const f of stripped) { fs.rmSync(path.join(to, f)); report.stripped.push(`${name}/${f}`); }
      if (name !== upstreamName) {
        const sk = path.join(to, 'SKILL.md');
        fs.writeFileSync(sk, fs.readFileSync(sk, 'utf8').replace(/^name:\s*.*$/m, `name: ${name}`));
      }
      // Drop the license next to the skill if the skill doesn't carry its own.
      for (const lic of ['LICENSE', 'LICENSE.txt', 'NOTICE']) {
        const l = path.join(repoDir, lic);
        if (fs.existsSync(l) && !fs.existsSync(path.join(to, lic)) && !fs.existsSync(path.join(to, 'LICENSE.txt'))) fs.copyFileSync(l, path.join(to, lic));
      }
      fs.writeFileSync(path.join(to, '.upstream.json'), JSON.stringify({
        source: src.id, repo: src.repo, commit: src.commit, path: path.relative(repoDir, from), license: src.license,
        upstream_name: upstreamName, stripped_large_files: stripped.length,
      }, null, 2) + '\n');
      report.installed.push(name);
    }
  }
}

// Keep restored heavy assets out of git.
if (!check && gitignoreLines.length) {
  const gi = path.join(ROOT, '.gitignore');
  const begin = '# >>> install-skills heavy assets (restore with --heavy-assets)';
  const end = '# <<< install-skills heavy assets';
  let text = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
  text = text.replace(new RegExp(`\\n?${begin}[\\s\\S]*?${end}\\n?`), '\n');
  text = text.trimEnd() + `\n\n${begin}\n${[...new Set(gitignoreLines)].sort().join('\n')}\n${end}\n`;
  fs.writeFileSync(gi, text);
}

console.log(`installed: ${report.installed.length}  already-present: ${report.skipped.length}  missing: ${report.missing.length}  large-files-stripped: ${report.stripped.length}`);
if (report.installed.length) console.log('  + ' + report.installed.join(', '));
if (report.missing.length) { console.log('  MISSING: ' + report.missing.join(', ')); process.exitCode = 1; }
