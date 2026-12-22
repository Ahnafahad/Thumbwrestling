// Stages the production client build for Cloudflare Workers Static Assets: copies infra/static/_headers into it,
// stamps version.json (so the smoke test and rollback can prove which build is live), and refuses to stage a
// build with test hooks. Never deploys anything.
//   node tools/ci/prepare-deploy.mjs [--dist apps/client/dist] [--sha <git sha>] [--game <dir>]
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { defaultGameDir, here, parseArgs } from './lib.mjs';

const args = parseArgs();
const gameDir = path.resolve(args.game ?? defaultGameDir);
const dist = path.resolve(gameDir, args.dist ?? 'apps/client/dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) { console.error(`no production build at ${dist} (npm run build -w apps/client)`); process.exit(1); }

const leak = spawnSync(process.execPath, [path.join(here, 'check-prod-hooks.mjs'), dist], { stdio: 'inherit' });
if (leak.status !== 0) { console.error('refusing to stage a build that contains test hooks'); process.exit(1); }

fs.copyFileSync(path.join(gameDir, 'infra/static/_headers'), path.join(dist, '_headers'));
let sha = args.sha ?? process.env.GITHUB_SHA;
if (!sha) { try { sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: gameDir, encoding: 'utf8' }).trim(); } catch { sha = 'unknown'; } }
const version = { sha, ref: process.env.GITHUB_REF_NAME ?? null, builtAt: new Date().toISOString() };
fs.writeFileSync(path.join(dist, 'version.json'), JSON.stringify(version) + '\n');
console.log(`staged ${path.relative(gameDir, dist)}: _headers + version.json ${JSON.stringify(version)}`);
