/**
 * The contract between the netcode / server verifier and the fight simulation (bible §4.1, §13.3).
 *
 * packages/sim implements this; packages/net and apps/server only ever talk to a sim through it, so
 * the netcode can be built and tested before the real sim exists (a mock lives in test/mock-sim.ts).
 *
 * Requirements on an implementation:
 * - **Deterministic:** the same params and the same input sequence give the same checksums on every
 *   JS engine (integer / fixed-point math only).
 * - **Pure step:** `step` depends only on its arguments. It MAY mutate and return the same object, or
 *   return a new one; the session snapshots with `serialize` and never relies on either behaviour.
 * - `serialize(deserialize(b))` round-trips exactly, and `deserialize(serialize(s))` continues
 *   identically to `s` (same future checksums).
 */

/** One player's input for one frame: a single byte (bible §5.2, `dir(3) | tier(1) | level(3) | tap/flick(1)`). */
export type FrameInput = number;

/** The neutral input (no gesture this frame). */
export const NO_INPUT: FrameInput = 0;

export interface BoutParams {
  /** Match seed (u32). */
  readonly seed: number;
  /** Thumb Style ids (u8, bible §11.3). */
  readonly styleP1: number;
  readonly styleP2: number;
  /** 0-based bout index within the match (Bo3 has up to 3 bouts). */
  readonly bout: number;
}

/** 1 = player 1 won, 2 = player 2 won, 0 = draw (bible §4.7 bell rules). */
export type BoutWinner = 0 | 1 | 2;

export interface BoutOutcome {
  readonly winner: BoutWinner;
}

export interface SimLike<S> {
  /** Changes whenever results for the same inputs could change. Replays carry it. */
  readonly simVersion: string;
  /** Hard upper bound on frames in one bout (bible: 30 s × 60 Hz = 1800, plus any pin/hit-stop slack). */
  readonly maxFrames: number;
  /** Initial state of one bout; `frame(init(p)) === 0`. */
  init(params: BoutParams): S;
  /** Advance one 60 Hz frame. `in1`/`in2` are uint8 inputs of player 1 / player 2 in their own frame of reference. */
  step(state: S, in1: FrameInput, in2: FrameInput): S;
  /** Number of steps applied since `init`. */
  frame(state: S): number;
  /** uint32 checksum of the whole state (bible §13.3: fnv1a). */
  checksum(state: S): number;
  serialize(state: S): Uint8Array;
  deserialize(bytes: Uint8Array): S;
  /** Non-null once the bout is over; `step` must not be called after that. */
  outcome(state: S): BoutOutcome | null;
  /** Optional: rejects bytes the input encoding can never produce (server-side sanity checks, §14). */
  isValidInput?(input: FrameInput): boolean;
}
