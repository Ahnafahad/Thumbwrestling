// Rooms expire quickly so that their deletion is part of the measured cost.
export * from '../src/limits.ts';
export const ROOM_TTL_MS = 15_000;
