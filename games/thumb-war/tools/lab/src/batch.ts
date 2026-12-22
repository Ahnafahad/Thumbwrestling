// Runs one bot batch with a proposal's numbers, spread over worker threads. Bouts, seeds and per-bout records are the
// balance tool's own (tools/balance), so a baseline here equals `npm run balance` with the same --bouts and --seed.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { makeJobs, runJobs, type BoutStat, type Job } from '../../balance/src/batch.ts';
import { withProposal, type Proposal } from './proposal.ts';

interface Work { lab: true; proposal: Proposal | null; jobs: Job[] }

export const defaultWorkers = (): number => Math.max(1, Math.min(availableParallelism(), 16));

export async function runBatch(proposal: Proposal | null, bouts: number, seed: number, workers = defaultWorkers()): Promise<BoutStat[]> {
  const jobs = makeJobs(bouts, seed);
  if (workers <= 1) return withProposal(proposal, () => runJobs(jobs));
  const parts = await Promise.all(Array.from({ length: workers }, (_, w) => new Promise<BoutStat[]>((resolve, reject) => {
    const work: Work = { lab: true, proposal, jobs: jobs.filter((_, i) => i % workers === w) };
    const t = new Worker(new URL('./batch.ts', import.meta.url), { workerData: work });
    t.once('message', resolve);
    t.once('error', reject);
    t.once('exit', (code) => reject(new Error(`a worker stopped early (exit code ${code})`)));
  })));
  return jobs.map((_, i) => parts[i % workers]![Math.floor(i / workers)]!); // back in job order
}

const work = workerData as Work | null;
if (!isMainThread && work?.lab) parentPort!.postMessage(withProposal(work.proposal, () => runJobs(work.jobs)));
