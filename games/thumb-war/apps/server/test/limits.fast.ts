// Shortened timeouts for the failure drills (swapped in for src/limits.ts by test/worker.ts).
export * from '../src/limits.ts';
export const ROOM_TTL_MS = 3_000;
export const JOIN_DEADLINE_MS = 1_000;
export const PAYOUT_RETRY_MS = 300;
