// Regenerates tests/golden/replays.json: bot bouts chosen to cover every rule path, plus fuzz replays.
// Run after an INTENDED rules/number change (and bump SIM_VERSION if old replays must stop verifying):
//   npm run golden:update
import fs from 'node:fs';
import { CONFIG, STYLE_IDS, replayToJson, rng, simulateReplay, type Replay, type SimEvent } from '../../packages/sim/src/index.ts';
import { BOT_KINDS, playBout } from '../../packages/bots/src/index.ts';

const want = ['reversal', 'gritUsed', 'kickOut', 'parry', 'clashEven', 'slip', 'stallWarning', 'cancel', 'fumble', 'hitPress', 'hitNudge', 'whiff', 'beat'];
const found = new Map<string, Replay>();
const ends = new Map<string, Replay>();
for (let seed = 1; seed < 4000 && (found.size < want.length || ends.size < 3); seed++) {
  const kinds = [BOT_KINDS[seed % 4]!, BOT_KINDS[(seed >> 2) % 4]!] as const;
  const styles = [STYLE_IDS[(seed >> 4) % 4]!, STYLE_IDS[(seed >> 6) % 4]!] as const;
  const r = playBout([kinds[0], kinds[1]], [styles[0], styles[1]], seed);
  const types = new Set(r.events.map((e) => e.type));
  for (const w of want) if (!found.has(w) && types.has(w as SimEvent['type'])) found.set(w, r.replay);
  const end = r.bout.endReason === 1 ? 'fall' : r.bout.bellRule === 1 ? 'bell-grip' : 'bell-center';
  if (!ends.has(end)) ends.set(end, r.replay);
}
// Grit carried in from an earlier bout of the match (§4.6.7).
const carried = playBout(['lightning', 'hustler'], ['trapArtist', 'quickSlip'], 77, { grit: [CONFIG.grit.max, 40], gritUsed: [false, false] }).replay;

const fuzz: Replay[] = [];
for (let k = 0; k < 4; k++) {
  const next = rng(1000 + k);
  const n = 1800;
  const a = new Uint8Array(n), b = new Uint8Array(n);
  for (let i = 0; i < n; i++) { a[i] = next() % 5 === 0 ? next() & 255 : 0; b[i] = next() % 5 === 0 ? next() & 255 : 0; }
  fuzz.push({ simVersion: CONFIG.simVersion, seed: 1000 + k, styles: [STYLE_IDS[k]!, STYLE_IDS[3 - k]!], inputs: [a, b] });
}

const cases = [
  ...[...found].map(([k, r]) => ({ name: `covers ${k}`, r })),
  ...[...ends].map(([k, r]) => ({ name: `ends by ${k}`, r })),
  { name: 'grit carried into a bout', r: carried },
  ...fuzz.map((r, i) => ({ name: `fuzz ${i}`, r })),
];
const out = cases.map(({ name, r }) => {
  const res = simulateReplay(r);
  return { name, replay: replayToJson(r), expect: { frames: res.bout.frame, winner: res.bout.winner, final: res.final, checksums: res.checksums } };
});
fs.writeFileSync(new URL('./replays.json', import.meta.url), JSON.stringify({ simVersion: CONFIG.simVersion, cases: out }) + '\n');
console.log(`wrote ${out.length} golden replays: ${out.map((c) => c.name).join(', ')}`);
const missing = want.filter((w) => !found.has(w));
if (missing.length) console.log('not covered by any bot bout:', missing.join(', '));
