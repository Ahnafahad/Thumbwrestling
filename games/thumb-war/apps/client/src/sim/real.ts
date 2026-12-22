// Adapter: packages/sim (the source of truth) → the client's `Sim<S>` view contract (./api).
// Presentation reads only SimView / SimEvent. Rules and numbers live in packages/sim/src/config.ts;
// nothing here changes them. This file only translates shapes:
//
//  1. Input bytes. @thumb-war/input packs `dir<<5 | tier<<4 | level<<1 | act`; packages/sim packs
//     `dir | tier<<3 | level<<4 | tap<<7`. Same fields, same direction codes (1 toward/up, 2 away/down,
//     3 left, 4 right), different bit order. `toSimByte` converts at this boundary, so replays and
//     netcode carry the sim's layout.
//  2. Input semantics the input package documents but the sim leaves to the client:
//     - FLICK outside a pin is dropped (the same gesture already sent its swipe a few ms earlier).
//     - ACTION (tap / Space) while pinned is the kick-out flick (§5.1: "Space = pin / kick-out";
//       keyboard players have no flick).
//  3. State codes, Grip / Grit scale, pin arc and sweet zone, event player conventions.

import {
  CONFIG, FLICK as SIM_FLICK, GRIP_SCALE, MOVE_IDS, S, STATE_NAMES, TAP as SIM_TAP,
  checksum as simChecksum, createBout, encodeInput, isVulnerable, step as simStep,
  type Bout, type BoutOptions as SimBoutOptions, type SimEvent as RawEvent, type Thumb,
} from '@thumb-war/sim';
import { ACTION, FLICK, decode } from '@thumb-war/input';
import type { BoutPhase, MoveName, PinView, Player, Sim, SimEvent, SimEventType, SimView, ThumbStateName, ThumbView } from './api';

/** `events` = client-shaped events of the last step; `raw` = the same events as packages/sim emitted them
 * (the audio engine consumes the sim's `{ f, type, p, v }` shape directly). */
export type RealState = { bout: Bout; events: readonly SimEvent[]; raw: readonly RawEvent[] };

/** Converts one @thumb-war/input byte to the packages/sim byte for player `me` in bout `b`. */
export function toSimByte(byte: number, b: Bout, me: Player): number {
  if (byte === 0) return 0;
  const pinned = b.p[me].state === S.pinned;
  if (byte === ACTION) return pinned ? SIM_FLICK : SIM_TAP;
  if (byte === FLICK) return pinned ? SIM_FLICK : 0;
  const d = decode(byte);
  if (d.kind !== 'swipe') return 0; // invalid bytes are no input
  return encodeInput(d.dir, d.tier === 1, d.level);
}

const STATE_VIEW: Record<(typeof STATE_NAMES)[number], ThumbStateName> = {
  neutral: 'neutral', startup: 'startup', active: 'active', recovery: 'recovery', staggered: 'staggered',
  parried: 'parried', slipped: 'slipped', pinned: 'pinned', pinning: 'pinning', reset: 'kickedOut', clashed: 'clash',
};

function stateLength(t: Thumb): number {
  switch (t.state) {
    case S.startup: return t.ms;
    case S.active: return t.ma;
    case S.recovery: case S.staggered: case S.parried: case S.slipped: case S.reset: case S.clashed: return t.dur;
    default: return 0;
  }
}

function thumbView(t: Thumb): ThumbView {
  // Facing of the current move in world space, scaled to length 1000; at rest, toward the opponent.
  let fx = 0, fy = t.side * 1000;
  const len = Math.hypot(t.vx, t.vy);
  if (len > 0) { fx = Math.round((t.vx / len) * 1000); fy = Math.round((t.vy / len) * 1000); }
  return {
    x: t.x, y: t.y, h: t.h, fx, fy,
    state: STATE_VIEW[STATE_NAMES[t.state]!],
    stateFrame: t.t,
    stateLength: stateLength(t),
    move: t.move >= 0 ? (MOVE_IDS[t.move] as MoveName) : null,
    grip: Math.floor(t.grip / GRIP_SCALE),
    grit: Math.round((t.grit * 100) / CONFIG.grit.max),
    vulnerable: isVulnerable(t),
    pinRing: t.ring === 1,
  };
}

/** Kick-out arc as the sim judges it (`flick` in packages/sim step.ts), normalised to 0…1. */
function pinView(b: Bout): PinView | null {
  const j: Player | -1 = b.p[0].state === S.pinned ? 0 : b.p[1].state === S.pinned ? 1 : -1;
  if (j === -1) return null;
  const t = b.p[j];
  const P = CONFIG.pin;
  // The flick lands on the next step, after `pinT` has advanced by one.
  const arc = ((t.pinT + 1) % P.arcPeriod) / P.arcPeriod;
  const zone = t.gritWindow > 0 ? CONFIG.grit.wideZonePermille : P.zoneBasePermille + Math.trunc((P.zoneGripPermille * t.grip) / (100 * GRIP_SCALE));
  const half = zone / 2000;
  return { pinner: (1 - j) as Player, beat: t.beats, arc, sweet: [0.5 - half, 0.5 + half] };
}

const PHASES: BoutPhase[] = ['opening', 'sweaty', 'sudden'];

export function viewOf(b: Bout): SimView {
  return {
    frame: b.frame,
    clock: Math.max(0, CONFIG.clock.bellAt - b.frame),
    phase: b.over ? 'over' : PHASES[b.phase] ?? 'opening',
    hitstop: b.hitstop,
    thumbs: [thumbView(b.p[0]), thumbView(b.p[1])],
    pin: pinView(b),
    result: b.over ? (b.winner as 0 | 1 | 2) : -1,
  };
}

const LOCATED = new Set<SimEventType>(['hitNudge', 'hitPress', 'clashEven', 'parry', 'pinLanded']);

/**
 * Sim events → client events. Conventions the presentation relies on:
 * - `beat.player` is the PINNER (the sim stamps the pinned thumb); `data` is the beat number.
 * - global events (phaseChange, bell, drawn boutEnd) use player 0; `data` carries the detail.
 * - an Even Clash is one event (the sim emits one per thumb), located at the contact midpoint.
 */
export function mapEvents(raw: readonly RawEvent[], b: Bout): SimEvent[] {
  const out: SimEvent[] = [];
  const mx = Math.trunc((b.p[0].x + b.p[1].x) / 2), my = Math.trunc((b.p[0].y + b.p[1].y) / 2);
  for (const e of raw) {
    if (e.type === 'clashEven' && e.p === 1) continue;
    let player = (e.p < 0 ? 0 : e.p) as Player;
    if (e.type === 'beat') player = (1 - e.p) as Player;
    const ev: SimEvent = { type: e.type as SimEventType, frame: e.f, player, data: e.v };
    if (LOCATED.has(ev.type)) { ev.x = mx; ev.y = my; }
    out.push(ev);
  }
  return out;
}

export type RealBoutOptions = { seed: number } & SimBoutOptions;

export const realSim: Sim<RealState> & {
  createWith(opts: RealBoutOptions): RealState;
  /** Wraps a bout built elsewhere (the match layer's `nextBout`). */
  fromBout(b: Bout): RealState;
  stepRaw(s: RealState, simP1: number, simP2: number): RealState;
} = {
  create: () => ({ bout: createBout(), events: [], raw: [] }),
  createWith: (opts) => ({ bout: createBout(opts), events: [], raw: [] }),
  fromBout: (b) => ({ bout: b, events: [], raw: [] }),
  step(s, p1, p2) {
    return this.stepRaw(s, toSimByte(p1, s.bout, 0), toSimByte(p2, s.bout, 1));
  },
  stepRaw(s, a, c) {
    const r = simStep(s.bout, a, c);
    return { bout: r.state, events: mapEvents(r.events, r.state), raw: r.events };
  },
  view: (s) => viewOf(s.bout),
  events: (s) => s.events,
  checksum: (s) => simChecksum(s.bout),
};
