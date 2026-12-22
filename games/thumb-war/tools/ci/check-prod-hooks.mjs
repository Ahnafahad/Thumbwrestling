// CLAUDE.md security rule: test hooks (window.__GAME__) exist only in `--mode test` builds; production builds
// fail if they leak. Independent of apps/client/scripts/check-prod-build.mjs (which the client owns), this also
// catches the compile-time flag, source maps and stray dev files in the deploy folder. (Test URL-flag names such
// as "idlebot" may survive as inert string literals: testFlag() returns false in production, so they aren't checked.)
//   node tools/ci/check-prod-hooks.mjs <dist-dir>
import fs from 'node:fs';
import path from 'node:path';
import { Gate, parseArgs, walk } from './lib.mjs';

const args = parseArgs();
const dir = args._[0];
const gate = new Gate('production build has no test hooks');
if (!dir || !fs.existsSync(dir)) { gate.fail(`build folder not found: ${dir}`); gate.finish(); }

const FORBIDDEN = [
  { re: /__GAME__/, why: 'window.__GAME__ test API' },
  { re: /__TEST_HOOKS__/, why: 'unreplaced __TEST_HOOKS__ define (build ran without the vite define)' },
  { re: /dist-test\//, why: 'reference to the test build folder' },
];
const files = walk(dir);
gate.check(files.some((f) => f.endsWith('index.html')), `no index.html in ${dir}`);
for (const f of files) {
  const rel = path.relative(dir, f);
  if (/\.map$/.test(f)) gate.fail(`${rel}: source map in production output`);
  if (/(^|\/)\.(env|dev\.vars)|\.peek\.mjs$/.test(rel)) gate.fail(`${rel}: dev/secret file in production output`);
  if (!/\.(m?js|html|css|json|webmanifest|svg)$/.test(f)) continue;
  const text = fs.readFileSync(f, 'utf8');
  for (const { re, why } of FORBIDDEN) if (re.test(text)) gate.fail(`${rel}: contains ${re.source} (${why})`);
}
console.log(`scanned ${files.length} files in ${dir}`);
gate.finish();
