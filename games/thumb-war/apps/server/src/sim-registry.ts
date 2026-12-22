/**
 * Sims the /verify route can re-simulate, by simVersion. Empty until packages/sim lands (session A);
 * then: `import { sim } from '@thumb-war/sim'; export const SIMS = [sim];` (it must satisfy SimLike).
 * Tests swap this module for test/sim-registry.mock.ts at bundle time.
 */
import type { SimLike } from '@thumb-war/net/core';

export const SIMS: readonly SimLike<unknown>[] = [];
