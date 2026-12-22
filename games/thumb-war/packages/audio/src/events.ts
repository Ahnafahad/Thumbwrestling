// The sim's event contract (bible §4.10, as emitted by packages/sim on claude/modest-volta-bwfbhy):
// { f: frame, type, p: player 0/1 or -1 for global, v: detail (move code, beat number, phase, winner…) }.
// Declared structurally here so this package has no dependency on the sim.

export const EVENT_TYPES = [
  'moveStart', 'cancel', 'fumble', 'hitNudge', 'hitPress', 'clashEven', 'parry', 'whiff', 'slip',
  'stallWarning', 'pinRingOn', 'pinRingOff', 'pinLanded', 'beat', 'kickOut', 'kickOutMiss', 'reversal',
  'gritReady', 'gritUsed', 'phaseChange', 'bell', 'boutEnd',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export interface SimEventLike { f: number; type: EventType; p: number; v: number }

/** Sim frame rate (bible §4.1). */
export const FPS = 60;

/** Clock thresholds in frames (bible §4.7; mirrors CONFIG.clock in packages/sim) [TUNE]. */
export const CLOCK = { sweatyAt: 900, suddenAt: 1500, bellAt: 1800 } as const;
