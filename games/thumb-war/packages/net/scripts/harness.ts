/**
 * Bible §16.3: 1,000 bouts between two headless peers over the lossy transport.
 * Usage: npm run harness -w @thumb-war/net [-- <bouts> [baseSeed]]
 * Writes evidence/netcode-harness.md and evidence/netcode-harness.json; exits 1 on any failure.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMarkdown, runHarness } from '../src/harness.ts';
import { createMockSim } from '../test/mock-sim.ts';

const bouts = Number(process.argv[2] ?? 1000);
const baseSeed = Number(process.argv[3] ?? 1);
const sim = createMockSim();
const { summary } = runHarness(sim, bouts, baseSeed);
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'evidence');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'netcode-harness.md'), renderMarkdown(summary, sim.simVersion));
writeFileSync(join(out, 'netcode-harness.json'), JSON.stringify({ simVersion: sim.simVersion, baseSeed, ...summary }, null, 2) + '\n');
console.log(`bouts=${summary.bouts} passed=${summary.passed} desyncs=${summary.desyncs} failures=${summary.failures.length}`);
console.log(`rollback histogram: ${JSON.stringify(summary.rollbackHistogram)} maxPredicted=${summary.maxPredicted}`);
console.log(`wall ${(summary.wallMs / 1000).toFixed(1)} s → ${out}`);
if (summary.passed !== summary.bouts) process.exit(1);
