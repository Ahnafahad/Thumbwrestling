import { parentPort, workerData } from 'node:worker_threads';
import { applyOverrides, runJobs, type Job } from './batch.ts';

const { jobs, sets } = workerData as { jobs: Job[]; sets: string[] };
applyOverrides(sets);
parentPort!.postMessage(runJobs(jobs));
