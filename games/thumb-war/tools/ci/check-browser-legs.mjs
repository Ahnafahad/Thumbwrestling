// Bible §16.2: golden replays must match in Node, Chromium AND WebKit. Playwright silently drops a project
// whose browser isn't installed (games/thumb-war/playwright.config.ts only adds WebKit when CI=true), so a
// green run can hide a missing leg. This reads the captured log and requires every leg to report N/N.
//   npm run test:browser 2>&1 | tee reports/ci/determinism.log
//   node tools/ci/check-browser-legs.mjs reports/ci/determinism.log [--legs chromium,webkit] [--min 15]
import fs from 'node:fs';
import { Gate, parseArgs } from './lib.mjs';

const args = parseArgs();
const log = args._[0];
const legs = String(args.legs ?? 'chromium,webkit').split(',');
const min = Number(args.min ?? 15);
const gate = new Gate('golden replays: browser legs');
if (!log || !fs.existsSync(log)) { gate.fail(`log file not found: ${log}`); gate.finish(); }
const text = fs.readFileSync(log, 'utf8');
for (const leg of legs) {
  // determinism.spec.ts prints "<browser>: <ok>/<total> golden replays identical"
  const m = [...text.matchAll(new RegExp(`\\b${leg}: (\\d+)/(\\d+) golden replays identical`, 'g'))].at(-1);
  if (!gate.check(Boolean(m), `${leg}: no result line — the ${leg} leg did not run`)) continue;
  const [ok, total] = [Number(m[1]), Number(m[2])];
  gate.check(ok === total, `${leg}: only ${ok}/${total} golden replays identical`);
  gate.check(total >= min, `${leg}: ${total} golden replays, need at least ${min}`);
  if (ok === total) console.log(`${leg}: ${ok}/${total} identical`);
}
gate.check(!/\b\d+ failed\b/.test(text), 'Playwright reported failed tests');
gate.finish();
