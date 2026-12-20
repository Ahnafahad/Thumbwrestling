// The client's view of the simulation (bible §4, §13.3). Presentation reads ONLY these shapes.
//
// packages/sim (session A) is the real implementation. Until it lands on main, `mock.ts`
// implements this interface so the client can be built and playtested. Swapping is one import
// in `sim/index.ts`; anything the real sim exposes differently is adapted there, not in render code.

export type Player = 0 | 1;
/** One uint8 per player per frame, produced by @thumb-war/input. */
export type InputByte = number;

export type ThumbStateName =
  | 'neutral' | 'startup' | 'active' | 'recovery'
  | 'staggered' | 'parried' | 'clash' | 'slipped'
  | 'pinning' | 'pinned' | 'kickedOut';

export type MoveName = 'jab' | 'lunge' | 'tuck' | 'retreat' | 'step' | 'flank' | 'counter' | 'pin';

export type ThumbView = {
  /** World-space sim units (§4.2): x lateral, y reach (P1 base negative), h tip height 0…1000. */
  x: number;
  y: number;
  h: number;
  /** Unit-ish facing of the last move in world space (sim units, any scale). */
  fx: number;
  fy: number;
  state: ThumbStateName;
  /** Frames spent in `state`, and its total length if known (0 = open-ended). */
  stateFrame: number;
  stateLength: number;
  move: MoveName | null;
  grip: number; // 0…100
  grit: number; // 0…100
  vulnerable: boolean;
  /** Pin ring lit on THIS thumb (the other player may pin it). */
  pinRing: boolean;
};

export type BoutPhase = 'opening' | 'sweaty' | 'sudden' | 'over';

export type PinView = {
  pinner: Player;
  beat: number; // 0…3
  /** Kick-out timing arc position 0…1 and the sweet zone [lo, hi] (§4.6 step 5). */
  arc: number;
  sweet: readonly [number, number];
};

export type SimView = {
  frame: number;
  /** Frames left on the 30 s clock (1800 at the start). */
  clock: number;
  phase: BoutPhase;
  hitstop: number;
  thumbs: readonly [ThumbView, ThumbView];
  pin: PinView | null;
  /** -1 while running; 0/1 winner; 2 draw. */
  result: -1 | 0 | 1 | 2;
};

export type SimEventType =
  | 'moveStart' | 'hitNudge' | 'hitPress' | 'clashEven' | 'parry' | 'whiff' | 'slip'
  | 'pinRingOn' | 'pinRingOff' | 'pinLanded' | 'beat' | 'kickOut' | 'reversal'
  | 'gritReady' | 'gritUsed' | 'phaseChange' | 'bell' | 'boutEnd';

/** §4.10: every event is stamped (frame, player). `x`/`y` locate it in sim space when useful. */
export type SimEvent = { type: SimEventType; frame: number; player: Player; x?: number; y?: number; data?: number };

export type BoutOptions = { seed: number };

export interface Sim<S> {
  create(opts: BoutOptions): S;
  /** Pure: returns a new state. `step(state, inputP1, inputP2)`, one call per 60 Hz frame. */
  step(state: S, p1: InputByte, p2: InputByte): S;
  view(state: S): SimView;
  /** Events emitted by the most recent step. */
  events(state: S): readonly SimEvent[];
  checksum(state: S): number;
}

/** Bible §4.1. */
export const TICK_HZ = 60;
export const BOUT_FRAMES = 30 * TICK_HZ;
