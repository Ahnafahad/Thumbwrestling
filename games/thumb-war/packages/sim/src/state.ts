import { CONFIG, GRIP_SCALE, STYLES, g, type MoveId, type StyleId, STYLE_IDS } from './config.ts';

/** Thumb states (bible §4.4). Plain numeric codes so the state hashes and copies cheaply. */
export const S = {
  neutral: 0,
  startup: 1,
  active: 2,
  recovery: 3,
  staggered: 4,
  parried: 5,
  slipped: 6,
  pinned: 7,
  pinning: 8,
  reset: 9, //   after a kick-out (not vulnerable)
  clashed: 10, // Even Clash recovery (not vulnerable)
} as const;
export type StateCode = (typeof S)[keyof typeof S];
export const STATE_NAMES = Object.keys(S) as (keyof typeof S)[];

export const MOVE_IDS: readonly MoveId[] = ['jab', 'lunge', 'tuck', 'retreat', 'step', 'flank', 'counter', 'pin'];
export const M = { none: -1, jab: 0, lunge: 1, tuck: 2, retreat: 3, step: 4, flank: 5, counter: 6, pin: 7 } as const;

/** What made a thumb vulnerable most recently: the "finish" cause if it is then pinned (balance gate §16.4). */
export const Opening = { none: 0, whiffLunge: 1, whiffFlank: 2, whiffCounter: 3, whiffPin: 4, pressLunge: 5, pressFlank: 6, parried: 7, slip: 8, reversal: 9 } as const;
export const OPENING_NAMES = Object.keys(Opening) as (keyof typeof Opening)[];

export const Phase = { opening: 0, sweaty: 1, sudden: 2 } as const;

export const EndReason = { none: 0, fall: 1, bell: 2 } as const;
export const BellRule = { none: 0, grip: 1, center: 2, draw: 3 } as const;

export interface Thumb {
  x: number;
  y: number;
  h: number;
  baseX: number;
  baseY: number;
  /** +1 for P1 (reach axis = +y), −1 for P2 */
  side: number;
  state: number;
  /** frames elapsed in the current state (1 = first frame) */
  t: number;
  move: number;
  /** frame data of the current move after style mods and telegraph */
  ms: number;
  ma: number;
  mr: number;
  /** total displacement vector of the current move, world space */
  vx: number;
  vy: number;
  /** frame the current move was committed / went active */
  moveStart: number;
  activeStart: number;
  /** 1 once the current move has hit, clashed or been resolved */
  resolved: number;
  /** recovery is vulnerable (whiffed Lunge / Flank / Counter / Pin) */
  vulnRecovery: number;
  /** duration of a timed state (staggered, parried, slipped, reset, clashed, recovery) */
  dur: number;
  cancels: number;
  telegraph: number;
  buf: number;
  bufAge: number;
  grip: number;
  gripMax: number;
  lastSpend: number;
  retreats: number;
  stallWarn: number;
  centerFrames: number;
  grit: number;
  gritReady: number;
  gritUsed: number;
  // pin bookkeeping (meaningful while pinned / pinning)
  pinT: number;
  beatT: number;
  beats: number;
  flickUsed: number;
  gripAtPin: number;
  gritWindow: number;
  slipTuck: number;
  /** ring lit on this thumb (it is the target) */
  ring: number;
  opening: number;
  style: number;
}

export interface Bout {
  simVersion: number;
  frame: number;
  phase: number;
  hitstop: number;
  over: number;
  /** 0 = P1, 1 = P2, 2 = draw, −1 = running */
  winner: number;
  endReason: number;
  bellRule: number;
  /** cause that produced the winning pin (Opening code), for the balance report */
  finish: number;
  p: [Thumb, Thumb];
}

export interface BoutOptions {
  styles?: [StyleId, StyleId];
  /** Grit carried over from earlier bouts of the match (§4.6: once per match) */
  grit?: [number, number];
  gritUsed?: [boolean, boolean];
}

function makeThumb(side: 1 | -1, style: StyleId, grit: number, gritUsed: boolean): Thumb {
  const w = CONFIG.world;
  const mods = STYLES[style];
  const baseY = -side * w.baseY;
  const max = g(mods.maxGrip);
  return {
    x: -side * w.baseX + 0,
    y: baseY + side * w.restReach,
    h: w.restHeight,
    baseX: -side * w.baseX + 0,
    baseY,
    side,
    state: S.neutral,
    t: 0,
    move: M.none,
    ms: 0, ma: 0, mr: 0, vx: 0, vy: 0,
    moveStart: 0,
    activeStart: 0,
    resolved: 0,
    vulnRecovery: 0,
    dur: 0,
    cancels: 0,
    telegraph: 0,
    buf: 0,
    bufAge: 0,
    grip: Math.min(g(CONFIG.grip.start), max),
    gripMax: max,
    lastSpend: 0,
    retreats: 0,
    stallWarn: 0,
    centerFrames: 0,
    grit,
    gritReady: !gritUsed && grit >= CONFIG.grit.max ? 1 : 0,
    gritUsed: gritUsed ? 1 : 0,
    pinT: 0, beatT: 0, beats: 0, flickUsed: 0, gripAtPin: 0, gritWindow: 0, slipTuck: 0,
    ring: 0,
    opening: Opening.none,
    style: STYLE_IDS.indexOf(style),
  };
}

export function createBout(opts: BoutOptions = {}): Bout {
  const [s1, s2] = opts.styles ?? ['classic', 'classic'];
  const grit = opts.grit ?? [0, 0];
  const used = opts.gritUsed ?? [false, false];
  return {
    simVersion: CONFIG.simVersion,
    frame: 0,
    phase: Phase.opening,
    hitstop: 0,
    over: 0,
    winner: -1,
    endReason: EndReason.none,
    bellRule: BellRule.none,
    finish: Opening.none,
    p: [makeThumb(1, s1, grit[0], used[0]), makeThumb(-1, s2, grit[1], used[1])],
  };
}

const THUMB_KEYS = Object.keys(makeThumb(1, 'classic', 0, false)) as (keyof Thumb)[];
const BOUT_KEYS = ['simVersion', 'frame', 'phase', 'hitstop', 'over', 'winner', 'endReason', 'bellRule', 'finish'] as const;

/** Canonical flat list of every number in the state (fixed key order). Used for checksums and copies. */
export function serialize(b: Bout): number[] {
  const out: number[] = [];
  for (const k of BOUT_KEYS) out.push(b[k]);
  for (const t of b.p) for (const k of THUMB_KEYS) out.push(t[k]);
  return out;
}

export function cloneBout(b: Bout): Bout {
  return { ...b, p: [{ ...b.p[0] }, { ...b.p[1] }] };
}

/** FNV-1a 32-bit over the canonical serialization (bible §13.3). Each number is folded in as 4 bytes (int32). */
export function checksum(b: Bout): number {
  let h = 0x811c9dc5;
  for (const v of serialize(b)) {
    let x = v | 0;
    for (let i = 0; i < 4; i++) {
      h ^= x & 0xff;
      h = Math.imul(h, 0x01000193) >>> 0;
      x >>>= 8;
    }
  }
  return h >>> 0;
}

/** Grip in whole points (presentation / bots). */
export const gripPoints = (t: Thumb): number => Math.floor(t.grip / GRIP_SCALE);
