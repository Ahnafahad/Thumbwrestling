// Balance CLI (bible §16.4): runs N bot-vs-bot bouts across every bot and style pairing on worker threads.
//   node tools/balance/src/cli.ts [--bouts 20000] [--seed 1] [--workers 4] [--set path=value ...]
//                                 [--label "…"] [--md out.md] [--json out.json]
import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { makeJobs, type BoutStat } from './batch.ts';
import { renderMarkdown, summarize } from './report.ts';

const args = process.argv.slice(2);
const opt = (name: string, dflt: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1]! : dflt; };
const sets: string[] = [];
args.forEach((a, i) => { if (a === '--set') sets.push(args[i + 1]!); });

const bouts = Number(opt('bouts', '20000'));
const seed = Number(opt('seed', '1'));
const workers = Math.max(1, Math.min(Number(opt('workers', String(availableParallelism()))), 16));
const label = opt('label', 'Balance run');
const mdOut = opt('md', '');
const jsonOut = opt('json', '');

const jobs = makeJobs(bouts, seed);
const t0 = performance.now();
const chunks = Array.from({ length: workers }, (_, w) => jobs.filter((_, i) => i % workers === w));
const results = await Promise.all(chunks.map((chunk) => new Promise<BoutStat[]>((resolve, reject) => {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { workerData: { jobs: chunk, sets } });
  worker.once('message', resolve);
  worker.once('error', reject);
})));
const stats = results.flat();
const seconds = (performance.now() - t0) / 1000;
const sum = summarize(stats);
const md = renderMarkdown(sum, { label, seed, sets, seconds });
console.log(md);
if (mdOut) { fs.mkdirSync(path.dirname(mdOut), { recursive: true }); fs.writeFileSync(mdOut, md + '\n'); }
if (jsonOut) {
  fs.mkdirSync(path.dirname(jsonOut), { recursive: true });
  fs.writeFileSync(jsonOut, JSON.stringify({ label, seed, sets, bouts, seconds, summary: sum }, null, 1) + '\n');
}
process.exitCode = sum.gate.median && sum.gate.styles && sum.gate.finishes ? 0 : 3;
