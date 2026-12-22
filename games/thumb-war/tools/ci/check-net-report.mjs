// Bible §16.3: two headless peers over a lossy loopback (RTT 20–200 ms, jitter 0–40 ms, loss 0–5 %),
// 1,000 bouts, 0 desyncs, rollback depth within budget (§14: max rollback 8 f).
// Reads the JSON written by `npm run harness -w packages/net` (packages/net/evidence/netcode-harness.json).
//   node tools/ci/check-net-report.mjs <report.json> [--require-real-sim]
import { Gate, budgets, parseArgs, readJson } from './lib.mjs';

const args = parseArgs();
const file = args._[0];
const b = budgets().net;
const gate = new Gate('§16.3 lossy-network harness');
let r;
try { r = readJson(file); } catch (e) { gate.fail(String(e.message)); gate.finish(); }

const num = (k) => (typeof r[k] === 'number' && Number.isFinite(r[k]) ? r[k] : NaN);
gate.check(num('bouts') >= b.minBouts, `bouts=${r.bouts}, need >= ${b.minBouts}`);
gate.check(num('desyncs') <= b.maxDesyncs, `desyncs=${r.desyncs}, budget ${b.maxDesyncs}`);
gate.check(num('passed') === num('bouts'), `passed=${r.passed} of bouts=${r.bouts}`);
gate.check(Array.isArray(r.failures) && r.failures.length === 0, `${r.failures?.length ?? '?'} bout failure(s): ${JSON.stringify(r.failures?.slice?.(0, 3))}`);
const hist = Array.isArray(r.rollbackHistogram) ? r.rollbackHistogram : [];
const deepest = hist.reduce((m, n, i) => (n > 0 ? i : m), -1);
gate.check(hist.length > 0, 'rollbackHistogram missing');
gate.check(deepest <= b.maxRollbackFrames, `rollback depth ${deepest} f exceeds max ${b.maxRollbackFrames} f`);
if (typeof r.maxPredicted === 'number') gate.check(r.maxPredicted <= b.maxRollbackFrames, `maxPredicted=${r.maxPredicted} exceeds ${b.maxRollbackFrames}`);

const mock = /mock/i.test(String(r.simVersion ?? ''));
if (mock) {
  const msg = `harness ran on a mock sim (simVersion=${r.simVersion}); §16.3 needs the real packages/sim before P3 exits`;
  if (args['require-real-sim']) gate.fail(msg); else gate.warn(msg);
}
console.log(`bouts=${r.bouts} desyncs=${r.desyncs} deepest rollback=${deepest} f sim=${r.simVersion}`);
gate.finish();
