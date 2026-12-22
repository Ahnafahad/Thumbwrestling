// Release-config guard (CLAUDE.md approvals + security rules; decision D5 deferred):
//  - infra/wrangler.toml and apps/server/wrangler.jsonc carry no account IDs, zone IDs or secrets;
//  - the client config serves apps/client/dist as a single-page app;
//  - every deploy job in infra/workflows/ and .github/workflows/ is locked behind vars.THUMB_WAR_DEPLOY == 'enabled'
//    (production also behind the "thumb-war-production" environment and a manual trigger);
//  - no workflow uses pull_request_target or interpolates untrusted ${{ }} expressions straight into shell;
//  - no real .dev.vars / .env file is committed under the game.
//   node tools/ci/check-release-config.mjs [--game <dir>] [--workflows <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { Gate, defaultGameDir, parseArgs, walk } from './lib.mjs';

const args = parseArgs();
const gameDir = path.resolve(args.game ?? defaultGameDir);
const repoRoot = path.resolve(gameDir, '../..');
const gate = new Gate('release config');
const rel = (p) => path.relative(repoRoot, p);
const HEX32 = /\b[0-9a-f]{32}\b/i;
const DEPLOY_CMD = /wrangler(?:-action)?[^\n]*\b(deploy(?!\s+--dry-run)|versions\s+(upload|deploy)|rollback|secret\s+put)\b|cloudflare\/wrangler-action/;
const GUARD = /vars\.THUMB_WAR_DEPLOY\s*==\s*'enabled'/;

// ---- wrangler configs ----
const clientCfg = path.join(gameDir, 'infra/wrangler.toml');
if (gate.check(fs.existsSync(clientCfg), `${rel(clientCfg)} missing`)) {
  const t = fs.readFileSync(clientCfg, 'utf8');
  const code = t.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
  gate.check(!/^\s*account_id\s*=/m.test(code), `${rel(clientCfg)}: account_id must not be committed (use CLOUDFLARE_ACCOUNT_ID secret)`);
  gate.check(!/^\s*zone_id\s*=/m.test(code), `${rel(clientCfg)}: zone_id must not be committed`);
  gate.check(!HEX32.test(code), `${rel(clientCfg)}: contains a 32-hex ID (account/zone/namespace) — use placeholders`);
  gate.check(/^\s*directory\s*=\s*"\.\.\/apps\/client\/dist"\s*$/m.test(code), `${rel(clientCfg)}: [assets] directory must be "../apps/client/dist"`);
  gate.check(/not_found_handling\s*=\s*"single-page-application"/.test(code), `${rel(clientCfg)}: not_found_handling must be "single-page-application" (friend links)`);
  gate.check(!/^\s*\[vars\]/m.test(code) || !/(TOKEN|SECRET|KEY|PASSWORD)\s*=/i.test(code), `${rel(clientCfg)}: secret-like value in [vars] — use wrangler secret put`);
}
const serverCfg = path.join(gameDir, 'apps/server/wrangler.jsonc');
if (fs.existsSync(serverCfg)) {
  const t = fs.readFileSync(serverCfg, 'utf8').replace(/^\s*\/\/.*$/gm, '');
  gate.check(!/"account_id"\s*:/.test(t), `${rel(serverCfg)}: account_id must not be committed`);
  gate.check(!HEX32.test(t), `${rel(serverCfg)}: contains a 32-hex ID — use placeholders`);
  gate.check(!/"(ROOM_SECRET|[A-Z_]*(TOKEN|SECRET|PASSWORD))"\s*:\s*"[^"]+"/.test(t), `${rel(serverCfg)}: secret value in config — use wrangler secret put`);
}
const headers = path.join(gameDir, 'infra/static/_headers');
if (gate.check(fs.existsSync(headers), `${rel(headers)} missing`)) {
  const h = fs.readFileSync(headers, 'utf8');
  for (const k of ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy']) gate.check(h.includes(k + ':'), `${rel(headers)}: missing ${k}`);
}

// ---- workflows ----
/** Splits a workflow into { name, text } job blocks (2-space indented keys under top-level "jobs:"). */
function jobs(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^jobs:\s*$/.test(l));
  if (start < 0) return [];
  const out = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^\S/.test(lines[i])) break;
    const m = lines[i].match(/^ {2}([A-Za-z0-9_-]+):\s*$/);
    if (m) out.push({ name: m[1], lines: [] });
    else if (out.length) out.at(-1).lines.push(lines[i]);
  }
  return out.map((j) => ({ name: j.name, text: j.lines.join('\n') }));
}
const wfDirs = [path.join(gameDir, 'infra/workflows'), path.resolve(args.workflows ?? path.join(repoRoot, '.github/workflows'))];
const files = wfDirs.flatMap((d) => walk(d, (f) => /\.ya?ml$/.test(f)));
let deployJobs = 0;
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8');
  gate.check(!/\bpull_request_target\b/.test(t), `${rel(f)}: pull_request_target is not allowed (runs fork code with secrets)`);
  // untrusted expressions must reach shell through env:, never interpolated into run: text
  const runLines = t.split('\n').filter((l, i, a) => /^\s*run:/.test(l) || (i > 0 && /^\s{8,}\S/.test(l) && a.slice(0, i).reverse().find((x) => /^\s*(run|with|env|if|name|uses|path):/.test(x))?.match(/^\s*run:/)));
  for (const l of runLines) if (/\$\{\{\s*(inputs\.|github\.event\.|github\.head_ref)/.test(l)) gate.fail(`${rel(f)}: untrusted expression interpolated into shell: ${l.trim().slice(0, 100)}`);
  const isTemplate = f.includes(`${path.sep}infra${path.sep}workflows${path.sep}`);
  for (const j of jobs(t)) {
    // only commands count: step names and comments may mention "deploy" freely
    const commands = j.text.split('\n').filter((l) => !/^\s*(-\s*)?name:/.test(l) && !/^\s*#/.test(l)).join('\n');
    if (!DEPLOY_CMD.test(commands)) continue;
    deployJobs++;
    const ifLine = j.text.split('\n').find((l) => /^ {4}if:/.test(l)) ?? '';
    const ifBlock = ifLine ? j.text.slice(j.text.indexOf(ifLine)).split('\n').slice(0, 4).join(' ') : '';
    gate.check(GUARD.test(ifBlock), `${rel(f)} job "${j.name}": deploys without the job-level guard if: vars.THUMB_WAR_DEPLOY == 'enabled'`);
    gate.check(/CLOUDFLARE_API_TOKEN:\s*\$\{\{\s*secrets\.CLOUDFLARE_API_TOKEN\s*\}\}/.test(j.text), `${rel(f)} job "${j.name}": the API token must come from secrets.CLOUDFLARE_API_TOKEN`);
    if (/production/i.test(path.basename(f)) || /production/.test(j.name)) {
      gate.check(/^ {4}environment:\s*thumb-war-production\s*$/m.test(j.text), `${rel(f)} job "${j.name}": production deploys need environment: thumb-war-production (CD approval)`);
      gate.check(/^on:\s*\n\s+workflow_dispatch:/m.test(t) && !/^\s+(push|schedule|workflow_run|pull_request):/m.test(t), `${rel(f)}: production deploys must be manual (workflow_dispatch only)`);
    }
    if (!isTemplate && !GUARD.test(ifBlock)) gate.fail(`${rel(f)}: an active workflow can deploy — D5 is deferred`);
  }
}
gate.check(deployJobs >= 2, `expected the preview and production deploy jobs in infra/workflows/, found ${deployJobs} deploy job(s)`);

// ---- committed secrets ----
for (const f of walk(gameDir, (p) => !p.includes(`${path.sep}node_modules${path.sep}`) && /(^|[\\/])(\.dev\.vars|\.env(\.[\w-]+)?)$/.test(p) && !/\.example$/.test(p))) {
  gate.fail(`${rel(f)}: secret file present in the working tree — must be gitignored, never committed`);
}
console.log(`checked ${files.length} workflow file(s), ${deployJobs} deploy job(s)`);
gate.finish();
