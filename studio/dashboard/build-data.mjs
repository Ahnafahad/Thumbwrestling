// Builds data.json for the dashboard from files that actually exist in the repo.
// Nothing is hard-coded: if a report or manifest is missing, the dashboard shows it as missing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p, d = null) => { try { return JSON.parse(fs.readFileSync(path.join(root, p), 'utf8')); } catch { return d; } };
const ls = (p) => (fs.existsSync(path.join(root, p)) ? fs.readdirSync(path.join(root, p)) : []);
const fm = (file) => {
  const t = fs.readFileSync(file, 'utf8');
  const head = (t.match(/^---\n([\s\S]*?)\n---/) || [])[1] ?? '';
  const get = (k) => {
    const lines = head.split('\n');
    const i = lines.findIndex((l) => l.startsWith(`${k}:`));
    if (i < 0) return '';
    let v = lines[i].slice(k.length + 1).trim();
    if (['>', '|', '>-', '|-', ''].includes(v)) { const b = []; for (let j = i + 1; j < lines.length && /^\s+/.test(lines[j]); j++) b.push(lines[j].trim()); v = b.join(' '); }
    if (v.startsWith('"')) { try { v = JSON.parse(v); } catch {} }
    return v;
  };
  return { name: get('name'), description: get('description') };
};

const skills = ls('.claude/skills').filter((n) => fs.existsSync(path.join(root, '.claude/skills', n, 'SKILL.md'))).map((n) => {
  const up = read(`.claude/skills/${n}/.upstream.json`);
  return { ...fm(path.join(root, '.claude/skills', n, 'SKILL.md')), origin: up ? up.source : 'studio', commit: up?.commit?.slice(0, 7) ?? null };
});
const agents = ls('.claude/agents').filter((f) => f.endsWith('.md')).map((f) => fm(path.join(root, '.claude/agents', f)));
const templates = ls('templates').map((t) => read(`templates/${t}/template.json`)).filter(Boolean);
const reports = ls('studio/reports').map((g) => {
  const r = read(`studio/reports/${g}/report.json`);
  return r && { ...r, screenshots: (r.screenshots ?? []).map((s) => `../reports/${g}/screenshots/${s}`) };
}).filter(Boolean);
const games = (read('studio/project-registry/projects.json', { projects: [] }).projects ?? []).map((p) => ({
  ...p,
  status: fs.existsSync(path.join(root, p.path, 'docs/PROJECT_STATUS.md')) ? fs.readFileSync(path.join(root, p.path, 'docs/PROJECT_STATUS.md'), 'utf8') : null,
  decisions: fs.existsSync(path.join(root, p.path, 'docs/DECISIONS.md')) ? fs.readFileSync(path.join(root, p.path, 'docs/DECISIONS.md'), 'utf8') : null,
}));
const data = {
  generated: new Date().toISOString(),
  games, templates, reports, agents,
  skills: { total: skills.length, byOrigin: skills.reduce((a, s) => ((a[s.origin] = (a[s.origin] ?? 0) + 1), a), {}), list: skills },
  assets: read('assets/asset-catalog.json', { sources: [] }),
  docs: ls('docs').filter((f) => f.endsWith('.md')),
};
fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'data.json'), JSON.stringify(data, null, 2));
console.log(`dashboard data: ${games.length} games, ${templates.length} templates, ${reports.length} reports, ${skills.length} skills, ${agents.length} agents`);
