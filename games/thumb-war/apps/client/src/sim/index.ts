// The one place that chooses the sim implementation: packages/sim through the ./real adapter.
export { realSim as sim, toSimByte, viewOf, mapEvents, type RealState as SimState } from './real';
export { createBot, idleBot, isBotKind, BOT_INFO, BOT_KINDS, type BotBrain, type BotKind } from './bot';
export * from './api';
