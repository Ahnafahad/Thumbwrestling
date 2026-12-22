/**
 * Economy simulation CLI.
 *
 *   npm run econ-sim -w @thumb-war/meta -- [--seasons 200] [--days 30] [--seed thumbwar]
 *       [--profiles casual,regular,heavy,wr40,wr50,wr60] [--config my-table.json] [--players players.json]
 *       [--out evidence/econ-sim]
 *
 * --config   a JSON MetaConfig (full table) to simulate instead of the bible placeholders.
 * --players  a JSON array of PlayerProfile to use instead of the built-in profiles.
 * --out      writes <out>.json (every day) and <out>.md (summary); otherwise prints the summary.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { DEFAULT_CONFIG, validateConfig, type MetaConfig } from '../src/config.ts';
import { DEFAULT_PLAYER_PROFILES, reportToMarkdown, runEconomySim, type PlayerProfile } from './econ-sim.ts';

const { values } = parseArgs({
  options: {
    seasons: { type: 'string', default: '200' },
    days: { type: 'string', default: '30' },
    seed: { type: 'string', default: 'thumbwar' },
    profiles: { type: 'string' },
    config: { type: 'string' },
    players: { type: 'string' },
    out: { type: 'string' },
  },
});

const config: MetaConfig = values.config ? JSON.parse(readFileSync(values.config, 'utf8')) : DEFAULT_CONFIG;
const issues = validateConfig(config);
if (issues.length) {
  console.error('Config is invalid:\n' + issues.map((i) => `  ${i.path}: ${i.message}`).join('\n'));
  process.exit(1);
}
let players: PlayerProfile[] = values.players ? JSON.parse(readFileSync(values.players, 'utf8')) : DEFAULT_PLAYER_PROFILES;
if (values.profiles) {
  const want = values.profiles.split(',');
  players = players.filter((p) => want.includes(p.id));
}
const seasons = Number(values.seasons);
const days = Number(values.days);
if (!Number.isInteger(seasons) || seasons < 1 || !Number.isInteger(days) || days < 1 || players.length === 0) {
  console.error('need --seasons >= 1, --days >= 1 and at least one profile');
  process.exit(1);
}

const t0 = performance.now();
const report = runEconomySim(config, { seasons, days, seed: values.seed!, profiles: players });
const md = reportToMarkdown(report);
if (values.out) {
  mkdirSync(dirname(values.out), { recursive: true });
  writeFileSync(`${values.out}.json`, JSON.stringify(report, null, 1) + '\n');
  writeFileSync(`${values.out}.md`, md + '\n');
  console.log(`wrote ${values.out}.json and ${values.out}.md`);
} else {
  console.log(md);
}
console.error(`simulated ${players.length} profiles × ${seasons} seasons × ${days} days in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
