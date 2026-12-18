// The one place that chooses the sim implementation. When packages/sim lands on main, replace the
// mock import with an adapter over `@thumb-war/sim` that satisfies `Sim<S>` from ./api.
import { mockSim, type MockState } from './mock';
export { createMockBot as createBot } from './bot';
export type { BotBrain } from './bot';
export * from './api';
export type SimState = MockState;
export const sim = mockSim;
export const SIM_IS_MOCK = true;
