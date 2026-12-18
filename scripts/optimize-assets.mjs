#!/usr/bin/env node
// Thin wrapper: node scripts/optimize-assets.mjs <in> <out> [--max-texture N] [--manifest file]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/asset-pipeline');
if (!fs.existsSync(path.join(pkg, 'node_modules'))) spawnSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: pkg, stdio: 'inherit' });
const r = spawnSync('node', [path.join(pkg, 'optimize.mjs'), ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(r.status ?? 1);
