// MOCK SIM: a small stand-in for packages/sim so the client can be built and playtested before
// session A's real sim lands. It follows the bible's rules loosely (§4.3 frame data, §4.5 clash,
// §4.6 pin/kick-out, §4.7 clock, §4.8 Grip) with integer math, but it is NOT the source of truth:
// no Counter, Grit, reversal, cancels or stall rule, and its geometry (bases at y = ±600) is a
// guess until the G1 grip analysis. Delete it once `packages/sim` is on main.

import { decode, Dir } from '@thumb-war/input';
import type { BoutOptions, BoutPhase, MoveName, Player, Sim, SimEvent, SimView, ThumbStateName, ThumbView } from './api';
import { BOUT_FRAMES } from './api';

const BASE_Y = 600;
const REST = 350;
const REACH = 850;
const CONTACT_R = 160;
const PIN_R = 210;
const G = 100; // grip is stored ×100

type MoveDef = { s: number; a: number; rw: number; rh: number; cost: number; d0: number; d1: number; axis: 'reach' | 'lat'; arc?: number; attack: boolean; h: number };
const MOVES: Record<Exclude<MoveName, 'counter' | 'pin'>, MoveDef> = {
  jab: { s: 4, a: 4, rw: 8, rh: 6, cost: 6, d0: 120, d1: 220, axis: 'reach', attack: true, h: 600 },
  lunge: { s: 12, a: 6, rw: 22, rh: 14, cost: 18, d0: 300, d1: 480, axis: 'reach', attack: true, h: 760 },
  tuck: { s: 2, a: 6, rw: 6, rh: 6, cost: 4, d0: -100, d1: -180, axis: 'reach', attack: false, h: 250 },
  retreat: { s: 4, a: 8, rw: 12, rh: 12, cost: 8, d0: -250, d1: -400, axis: 'reach', attack: false, h: 450 },
  step: { s: 3, a: 5, rw: 7, rh: 7, cost: 5, d0: 120, d1: 220, axis: 'lat', attack: false, h: 520 },
  flank: { s: 8, a: 8, rw: 16, rh: 16, cost: 12, d0: 300, d1: 450, axis: 'lat', arc: 80, attack: true, h: 680 },
};
const HALF_FULL: Record<number, [keyof typeof MOVES, keyof typeof MOVES]> = {
  [Dir.TOWARD]: ['jab', 'lunge'], [Dir.AWAY]: ['tuck', 'retreat'], [Dir.LEFT]: ['step', 'flank'], [Dir.RIGHT]: ['step', 'flank'],
};

type Thumb = {
  x: number; y: number; h: number; fx: number; fy: number;
  state: ThumbStateName; sf: number; slen: number; move: MoveName | null;
  sx: number; sy: number; dx: number; dy: number; hit: boolean; whiffed: boolean;
  activeAt: number; grip: number; idle: number; buf: number; bufAge: number; dirCode: number; level: number; tier: 0 | 1;
  centerFrames: number;
};
export type MockState = {
  frame: number; clock: number; hitstop: number; phase: BoutPhase;
  t: [Thumb, Thumb]; ring: [boolean, boolean];
  pin: null | { pinner: Player; start: number; beat: number; flicked: boolean };
  result: -1 | 0 | 1 | 2; events: SimEvent[];
};

const newThumb = (p: Player): Thumb => {
  const s = p === 0 ? -1 : 1;
  return { x: 0, y: s * (BASE_Y - REST), h: 500, fx: 0, fy: -s, state: 'neutral', sf: 0, slen: 0, move: null, sx: 0, sy: 0, dx: 0, dy: 0, hit: false, whiffed: false, activeAt: 0, grip: 100 * G, idle: 0, buf: 0, bufAge: 0, dirCode: 0, level: 0, tier: 0, centerFrames: 0 };
};
const clone = (s: MockState): MockState => ({ ...s, t: [{ ...s.t[0] }, { ...s.t[1] }], ring: [s.ring[0], s.ring[1]], pin: s.pin && { ...s.pin }, events: [] });
const isqrt = (n: number) => Math.floor(Math.sqrt(n)); // inputs are integers < 2^31: exact enough for a mock
const dist = (a: Thumb, b: Thumb) => isqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
/** P2's own frame is mirrored: toward = world −y, its right = world −x. */
const own = (p: Player, dx: number, dy: number): [number, number] => (p === 0 ? [dx, dy] : [-dx, -dy]);

function setState(t: Thumb, st: ThumbStateName, len: number) { t.state = st; t.sf = 0; t.slen = len; }
function vulnerable(t: Thumb): boolean {
  if (t.state === 'staggered' || t.state === 'parried') return true;
  if (t.state === 'slipped') return t.sf < 30;
  return t.state === 'recovery' && t.whiffed && (t.move === 'lunge' || t.move === 'flank' || t.move === 'pin');
}
function clampReach(t: Thumb, p: Player) {
  const by = p === 0 ? -BASE_Y : BASE_Y;
  const dx = t.x, dy = t.y - by, d = isqrt(dx * dx + dy * dy);
  if (d > REACH) { t.x = Math.trunc((dx * REACH) / d); t.y = by + Math.trunc((dy * REACH) / d); }
}
function spend(s: MockState, t: Thumb, cost: number) {
  const mul = s.phase === 'opening' ? 1 : 1.5;
  t.grip -= Math.round(cost * mul) * G; t.idle = 0;
}

function startMove(s: MockState, p: Player, byte: number): boolean {
  const t = s.t[p], d = decode(byte);
  if (d.kind !== 'swipe') return false;
  // Pin: tap (handled by caller) or AWAY swipe while the opponent's ring is lit.
  if (d.dir === Dir.AWAY && s.ring[(1 - p) as Player]) return startPin(s, p);
  const name = HALF_FULL[d.dir][d.tier];
  const m = MOVES[name];
  t.move = name; t.dirCode = d.dir; t.level = d.level; t.tier = d.tier; t.hit = false; t.whiffed = false;
  const amt = m.d0 + Math.trunc(((m.d1 - m.d0) * d.level) / 7);
  let ox = 0, oy = 0;
  if (m.axis === 'reach') oy = amt; else { ox = d.dir === Dir.RIGHT ? amt : -amt; oy = m.arc ?? 0; }
  [t.dx, t.dy] = own(p, ox, oy);
  const len = Math.hypot(t.dx, t.dy) || 1;
  t.fx = Math.round((t.dx / len) * 1000); t.fy = Math.round((t.dy / len) * 1000);
  spend(s, t, m.cost);
  setState(t, 'startup', m.s);
  s.events.push({ type: 'moveStart', frame: s.frame, player: p, data: d.dir * 16 + d.tier * 8 + d.level });
  return true;
}
function startPin(s: MockState, p: Player): boolean {
  const t = s.t[p];
  t.move = 'pin'; t.whiffed = false; t.hit = false;
  spend(s, t, 15);
  setState(t, 'startup', 6);
  s.events.push({ type: 'moveStart', frame: s.frame, player: p, data: 0 });
  return true;
}
const actionable = (t: Thumb) => t.state === 'neutral';

function handleInput(s: MockState, p: Player, byte: number) {
  const t = s.t[p], d = decode(byte);
  if (d.kind === 'none') return;
  if (t.state === 'pinned') {
    if ((d.kind === 'flick' || d.kind === 'action') && s.pin && !s.pin.flicked) tryKickOut(s, p);
    return;
  }
  if (d.kind === 'flick') return; // flick is kick-out only
  // §5.2 upgrade: same direction, full tier, during startup frames 1–3 of the half move.
  if (d.kind === 'swipe' && d.tier === 1 && t.state === 'startup' && t.tier === 0 && t.dirCode === d.dir && t.sf < 3 && t.move !== 'pin') {
    const name = HALF_FULL[d.dir][1], m = MOVES[name], half = MOVES[t.move as keyof typeof MOVES];
    t.move = name; t.tier = 1; t.level = d.level;
    const amt = m.d0 + Math.trunc(((m.d1 - m.d0) * d.level) / 7);
    const [ox, oy] = m.axis === 'reach' ? [0, amt] : [d.dir === Dir.RIGHT ? amt : -amt, m.arc ?? 0];
    [t.dx, t.dy] = own(p, ox, oy);
    spend(s, t, m.cost - half.cost);
    t.slen = m.s;
    s.events.push({ type: 'moveStart', frame: s.frame, player: p, data: d.dir * 16 + 8 + d.level });
    return;
  }
  if (actionable(t)) {
    if (d.kind === 'action') { if (s.ring[(1 - p) as Player]) startPin(s, p); return; }
    startMove(s, p, byte);
    return;
  }
  // buffer (§4.3) with fumble (§4.8)
  if (t.buf) spend(s, t, 3);
  t.buf = byte; t.bufAge = 0;
}

function tryKickOut(s: MockState, p: Player) {
  const pin = s.pin!; pin.flicked = true;
  const v = view(s), pv = v.pin!;
  if (pv.arc >= pv.sweet[0] && pv.arc <= pv.sweet[1]) {
    const pinner = s.t[pin.pinner], pinned = s.t[p];
    pinned.grip = Math.min(100 * G, pinned.grip + 10 * G); pinner.grip -= 10 * G;
    for (const q of [0, 1] as Player[]) { const th = s.t[q]; th.y = q === 0 ? -(BASE_Y - REST) : BASE_Y - REST; th.x = 0; th.h = 500; setState(th, 'kickedOut', 20); th.move = null; }
    s.pin = null;
    s.hitstop = 6;
    s.events.push({ type: 'kickOut', frame: s.frame, player: p });
  }
}

function resolveContacts(s: MockState) {
  const [a, b] = s.t;
  const d = dist(a, b);
  for (const p of [0, 1] as Player[]) {
    const t = s.t[p], o = s.t[(1 - p) as Player];
    if (t.state !== 'active' || t.hit || !t.move || t.move === 'pin' || !MOVES[t.move as keyof typeof MOVES]?.attack) continue;
    const r = CONTACT_R - (o.move === 'tuck' && o.state === 'active' ? 40 : 0);
    if (d >= r) continue;
    const mx = (t.x + o.x) >> 1, my = (t.y + o.y) >> 1;
    const oAttacking = o.state === 'active' && o.move && o.move !== 'pin' && MOVES[o.move as keyof typeof MOVES]?.attack;
    if (oAttacking && t.fx * o.fx + t.fy * o.fy < -500 * 1000) {
      t.hit = o.hit = true;
      const late = t.activeAt - o.activeAt;
      if (Math.abs(late) <= 3) {
        for (const th of [t, o]) { th.grip -= 12 * G; th.x -= Math.trunc(th.fx / 5); th.y -= Math.trunc(th.fy / 5); setState(th, 'clash', 18); }
        s.hitstop = 4;
        s.events.push({ type: 'clashEven', frame: s.frame, player: p, x: mx, y: my });
      } else {
        const [winner, loser] = late > 0 ? [t, o] : [o, t];
        const wp = (late > 0 ? p : 1 - p) as Player;
        loser.grip -= 25 * G; setState(loser, 'parried', 30); setState(winner, 'recovery', 8);
        s.hitstop = 6;
        s.events.push({ type: 'parry', frame: s.frame, player: wp, x: mx, y: my });
      }
      return;
    }
    t.hit = true;
    if (t.move === 'jab') {
      o.x += Math.trunc((t.fx * 150) / 1000); o.y += Math.trunc((t.fy * 150) / 1000); o.grip -= 6 * G;
      s.events.push({ type: 'hitNudge', frame: s.frame, player: p, x: mx, y: my });
    } else {
      o.grip -= 15 * G; setState(o, 'staggered', 24); o.move = null; s.hitstop = 5;
      s.events.push({ type: 'hitPress', frame: s.frame, player: p, x: mx, y: my });
    }
  }
}

function advanceThumb(s: MockState, p: Player) {
  const t = s.t[p];
  t.sf++;
  const m = t.move && t.move !== 'pin' && t.move !== 'counter' ? MOVES[t.move as keyof typeof MOVES] : null;
  const hTarget = t.state === 'active' && m ? m.h : t.state === 'startup' ? 420 : t.state === 'pinned' ? 80 : t.state === 'pinning' ? 300 : 500;
  t.h += Math.trunc((hTarget - t.h) / 3);
  if (t.state === 'startup' && t.sf >= t.slen) {
    if (t.move === 'pin') {
      const q = (1 - p) as Player, o = s.t[q];
      if (vulnerable(o) && dist(t, o) < PIN_R + 60) {
        setState(t, 'pinning', 0); setState(o, 'pinned', 0); o.move = null;
        t.x = o.x; t.y = o.y + (p === 0 ? -40 : 40);
        s.pin = { pinner: p, start: s.frame, beat: 0, flicked: false };
        s.hitstop = 8;
        s.events.push({ type: 'pinLanded', frame: s.frame, player: p, x: o.x, y: o.y });
      } else { t.whiffed = true; setState(t, 'recovery', 24); s.events.push({ type: 'whiff', frame: s.frame, player: p }); }
      return;
    }
    t.sx = t.x; t.sy = t.y; t.activeAt = s.frame;
    setState(t, 'active', m!.a);
  } else if (t.state === 'active' && m) {
    t.x = t.sx + Math.trunc((t.dx * t.sf) / m.a); t.y = t.sy + Math.trunc((t.dy * t.sf) / m.a);
    clampReach(t, p);
    if (t.sf >= m.a) {
      if (!t.hit && m.attack) { t.whiffed = true; s.events.push({ type: 'whiff', frame: s.frame, player: p }); }
      setState(t, 'recovery', t.hit ? m.rh : m.rw);
    }
  } else if ((t.state === 'recovery' || t.state === 'staggered' || t.state === 'parried' || t.state === 'clash' || t.state === 'kickedOut') && t.sf >= t.slen) {
    setState(t, 'neutral', 0); t.move = null; t.whiffed = false;
  } else if (t.state === 'slipped' && t.sf >= 60) {
    setState(t, 'neutral', 0); t.grip = 35 * G;
  }
  // buffered input fires on the first actionable frame
  if (t.buf) {
    t.bufAge++;
    if (actionable(t)) { const b = t.buf; t.buf = 0; handleInput(s, p, b); }
    else if (t.bufAge > 9) t.buf = 0;
  }
  // regen
  t.idle++;
  if (s.phase === 'opening' && t.idle > 30 && t.state === 'neutral') t.grip = Math.min(100 * G, t.grip + 25);
  if (t.grip <= 0 && t.state !== 'slipped' && t.state !== 'pinned') {
    t.grip = 0; setState(t, 'slipped', 60); t.move = null;
    s.events.push({ type: 'slip', frame: s.frame, player: p, x: t.x, y: t.y });
  }
  if ((p === 0 && t.y > 0) || (p === 1 && t.y < 0)) t.centerFrames++;
}

function endBout(s: MockState, result: 0 | 1 | 2) {
  s.result = result; s.phase = 'over';
  s.events.push({ type: 'boutEnd', frame: s.frame, player: result === 1 ? 1 : 0, data: result });
}

function step(prev: MockState, i1: number, i2: number): MockState {
  const s = clone(prev);
  s.frame++;
  if (s.result !== -1) return s;
  if (s.hitstop > 0) { s.hitstop--; return s; } // hit-stop is a sim state: both peers freeze
  handleInput(s, 0, i1);
  handleInput(s, 1, i2);
  advanceThumb(s, 0);
  advanceThumb(s, 1);
  resolveContacts(s);
  // pin count
  if (s.pin) {
    const beatLen = s.phase === 'sudden' ? 15 : 30;
    const k = Math.floor((s.frame - s.pin.start) / beatLen);
    if (k > s.pin.beat) {
      s.pin.beat = k;
      s.events.push({ type: 'beat', frame: s.frame, player: s.pin.pinner, data: k });
      if (k >= 3) { endBout(s, s.pin.pinner); return s; }
    }
  }
  // pin rings
  for (const q of [0, 1] as Player[]) {
    const o = s.t[q], me = s.t[(1 - q) as Player];
    const lit = !s.pin && vulnerable(o) && dist(o, me) < PIN_R + 200 && me.state !== 'startup' && me.state !== 'recovery';
    if (lit !== s.ring[q]) { s.ring[q] = lit; s.events.push({ type: lit ? 'pinRingOn' : 'pinRingOff', frame: s.frame, player: q }); }
  }
  // clock
  s.clock--;
  const ph: BoutPhase = s.clock <= 300 ? 'sudden' : s.clock <= 900 ? 'sweaty' : 'opening';
  if (ph !== s.phase) { s.phase = ph; s.events.push({ type: 'phaseChange', frame: s.frame, player: 0, data: ph === 'sweaty' ? 1 : 2 }); }
  if (s.clock <= 0) {
    s.events.push({ type: 'bell', frame: s.frame, player: 0 });
    const [a, b] = s.t, diff = Math.trunc((a.grip - b.grip) / G);
    endBout(s, diff >= 3 ? 0 : diff <= -3 ? 1 : a.centerFrames > b.centerFrames ? 0 : b.centerFrames > a.centerFrames ? 1 : 2);
  }
  return s;
}

function thumbView(s: MockState, p: Player): ThumbView {
  const t = s.t[p];
  return {
    x: t.x, y: t.y, h: t.h, fx: t.fx, fy: t.fy, state: t.state, stateFrame: t.sf, stateLength: t.slen, move: t.move,
    grip: Math.max(0, Math.round(t.grip / G)), grit: 0, vulnerable: vulnerable(t), pinRing: s.ring[p],
  };
}

function view(s: MockState): SimView {
  let pin: SimView['pin'] = null;
  if (s.pin) {
    const pinned = s.t[(1 - s.pin.pinner) as Player];
    const w = 0.08 + 0.22 * (Math.max(0, pinned.grip) / (100 * G));
    pin = { pinner: s.pin.pinner, beat: s.pin.beat, arc: ((s.frame - s.pin.start) % 36) / 36, sweet: [0.5 - w / 2, 0.5 + w / 2] };
  }
  return { frame: s.frame, clock: Math.max(0, s.clock), phase: s.phase, hitstop: s.hitstop, thumbs: [thumbView(s, 0), thumbView(s, 1)], pin, result: s.result };
}

function checksum(s: MockState): number {
  let h = 0x811c9dc5;
  const mix = (n: number) => { for (let i = 0; i < 4; i++) { h ^= (n >>> (i * 8)) & 0xff; h = Math.imul(h, 0x01000193) >>> 0; } };
  mix(s.frame); mix(s.clock); mix(s.hitstop);
  for (const t of s.t) { mix(t.x); mix(t.y); mix(t.h); mix(t.grip); mix(t.sf); mix(t.buf); }
  return h >>> 0;
}

export const mockSim: Sim<MockState> = {
  create: (_opts: BoutOptions) => ({ frame: 0, clock: BOUT_FRAMES, hitstop: 0, phase: 'opening', t: [newThumb(0), newThumb(1)], ring: [false, false], pin: null, result: -1, events: [] }),
  step,
  view,
  events: (s) => s.events,
  checksum,
};
