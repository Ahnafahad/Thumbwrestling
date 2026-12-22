// The fight rules (bible §4) as one pure, deterministic step. Integers only, no Math.sin/sqrt/random, no I/O.
// Both players are processed symmetrically: every decision in a phase reads the state as it was at the start of
// that phase, so P1 never gets an advantage from being index 0.

import { CONFIG, STYLES, STYLE_IDS, g, type MoveData } from './config.ts';
import { Dir, decodeInput, dirVector } from './input.ts';
import { clamp, dist2, idiv, isqrt, approach } from './math.ts';
import {
  BellRule, EndReason, M, MOVE_IDS, Opening, Phase, S, cloneBout,
  type Bout, type Thumb,
} from './state.ts';

export type EventType =
  | 'moveStart' | 'cancel' | 'fumble' | 'hitNudge' | 'hitPress' | 'clashEven' | 'parry' | 'whiff' | 'slip'
  | 'stallWarning' | 'pinRingOn' | 'pinRingOff' | 'pinLanded' | 'beat' | 'kickOut' | 'kickOutMiss' | 'reversal'
  | 'gritReady' | 'gritUsed' | 'phaseChange' | 'bell' | 'boutEnd';

/** `p` = player index (0/1) or −1 for global events; `v` = event detail (move code, beat number, phase, winner…). */
export interface SimEvent { f: number; type: EventType; p: number; v: number }

const W = CONFIG.world;
const MOVES: readonly MoveData[] = MOVE_IDS.map((id) => CONFIG.moves[id]);
const CLASHABLE = new Set<number>([M.jab, M.lunge, M.flank, M.counter]);
const HALF_MOVES = new Set<number>([M.jab, M.step, M.tuck]);
const ATTACKS = new Set<number>([M.jab, M.lunge, M.flank]);

const style = (t: Thumb) => STYLES[STYLE_IDS[t.style]!];

function emit(ev: SimEvent[] | null, f: number, type: EventType, p: number, v = 0): void {
  if (ev) ev.push({ f, type, p, v });
}

// ── helpers ──────────────────────────────────────────────────────────────────────────

export function isVulnerable(t: Thumb): boolean {
  switch (t.state) {
    case S.recovery: return t.vulnRecovery === 1;
    case S.staggered:
    case S.parried: return true;
    case S.slipped: return t.t <= CONFIG.grip.slipVulnerableFrames;
    default: return false;
  }
}

/** Pin ring on `target`: pinner is in Neutral or Active (not S/R), target is vulnerable and within PIN_R (§4.6). */
export function ringLit(b: Bout, pinner: number): boolean {
  const me = b.p[pinner];
  const op = b.p[1 - pinner]!;
  if (me.state !== S.neutral && me.state !== S.active) return false;
  if (!isVulnerable(op)) return false;
  return dist2(me.x, me.y, op.x, op.y) <= W.pinR * W.pinR;
}

/** Opponent is in Startup or Active of an attack that has not resolved: a swipe into it becomes a Counter. */
function incomingAttack(op: Thumb): boolean {
  return (op.state === S.startup || op.state === S.active) && ATTACKS.has(op.move) && op.resolved === 0;
}

function clampTip(t: Thumb): void {
  t.x = clamp(t.x, -W.halfWidth, W.halfWidth);
  const dx = t.x - t.baseX;
  const dy = t.y - t.baseY;
  const d2 = dx * dx + dy * dy;
  if (d2 > W.reach * W.reach) {
    const r = isqrt(d2);
    const d = r * r === d2 ? r : r + 1; // ceil(sqrt): truncation can then only land inside the disc
    t.x = t.baseX + idiv(dx * W.reach, d);
    t.y = t.baseY + idiv(dy * W.reach, d);
  }
}

/** Push a tip back toward its own base along the reach axis. */
function pushBack(t: Thumb, amount: number): void {
  t.y -= t.side * amount;
  clampTip(t);
}

function spend(b: Bout, t: Thumb, points: number): void {
  let amt = g(points);
  if (b.phase >= Phase.sweaty) amt = idiv(amt * CONFIG.clock.sweatyCostNum, CONFIG.clock.sweatyCostDen);
  t.grip -= amt;
  t.lastSpend = b.frame;
}

/** Grip lost to the opponent's action: also fills Grit. */
function damage(t: Thumb, points: number): void {
  t.grip -= g(points);
  if (t.gritUsed === 0) t.grit = Math.min(t.grit + points * CONFIG.grit.perGripLost, CONFIG.grit.max);
}

function addGrit(t: Thumb, pts: number): void {
  if (t.gritUsed === 0) t.grit = Math.min(t.grit + pts, CONFIG.grit.max);
}

function enter(t: Thumb, state: number, dur: number): void {
  t.state = state;
  t.t = 0;
  t.dur = dur;
}

function toNeutral(t: Thumb): void {
  t.state = S.neutral;
  t.t = 0;
  t.move = M.none;
  t.cancels = 0;
  t.telegraph = 0;
  t.resolved = 0;
  t.vulnRecovery = 0;
}

function clearPin(t: Thumb): void {
  t.pinT = 0; t.beatT = 0; t.beats = 0; t.flickUsed = 0; t.gripAtPin = 0; t.gritWindow = 0;
}

const WHIFF_OPENING: Record<number, number> = {
  [M.lunge]: Opening.whiffLunge,
  [M.flank]: Opening.whiffFlank,
  [M.counter]: Opening.whiffCounter,
  [M.pin]: Opening.whiffPin,
};

function whiff(b: Bout, i: number, ev: SimEvent[] | null): void {
  const t = b.p[i]!;
  const data = MOVES[t.move]!;
  t.resolved = 1;
  t.vulnRecovery = data.whiffVulnerable ? 1 : 0;
  if (t.vulnRecovery) t.opening = WHIFF_OPENING[t.move] ?? Opening.none;
  enter(t, S.recovery, t.mr);
  emit(ev, b.frame, 'whiff', i, t.move);
}

// ── moves ────────────────────────────────────────────────────────────────────────────

function startMove(b: Bout, i: number, move: number, dir: number, level: number, extraCost: number, telegraph: boolean, ev: SimEvent[] | null): void {
  const t = b.p[i]!;
  const op = b.p[1 - i]!;
  const data = MOVES[move]!;
  const mods = style(t);
  const lateral = move === M.step || move === M.flank;
  let disp = data.dispMin + idiv((data.dispMax - data.dispMin) * level, 7);
  if (lateral) disp = idiv(disp * mods.lateralDispPct, 100);

  t.move = move;
  t.ms = data.s + (lateral ? mods.lateralStartup : 0) + (telegraph ? CONFIG.cancel.lungeExtraStartup : 0);
  t.ma = data.a;
  t.mr = data.rWhiff + (move === M.lunge || move === M.flank ? mods.whiffRecoveryExtra : 0);
  t.telegraph = telegraph ? 1 : 0;

  if (move === M.counter) {
    const dx = op.x - t.x;
    const dy = op.y - t.y;
    const d = isqrt(dx * dx + dy * dy);
    if (d === 0) { t.vx = 0; t.vy = t.side * disp; } else { t.vx = idiv(dx * disp, d); t.vy = idiv(dy * disp, d); }
  } else {
    const [ux, uy] = dirVector(dir);
    t.vx = ux * t.side * disp;
    t.vy = uy * t.side * disp + (move === M.flank ? t.side * data.arcForward : 0);
  }

  spend(b, t, data.cost + extraCost);
  t.state = S.startup;
  t.t = 1;
  t.moveStart = b.frame;
  t.resolved = 0;
  t.vulnRecovery = 0;
  emit(ev, b.frame, 'moveStart', i, move);

  if (move === M.retreat) {
    t.retreats++;
    if (t.retreats >= CONFIG.grip.stallRetreats && t.stallWarn === 0) {
      t.stallWarn = 1;
      emit(ev, b.frame, 'stallWarning', i);
    }
  }
}

function startPin(b: Bout, i: number, ev: SimEvent[] | null): void {
  const t = b.p[i]!;
  const data = CONFIG.moves.pin;
  t.move = M.pin;
  t.ms = data.s;
  t.ma = 0;
  t.mr = data.rWhiff;
  t.vx = 0;
  t.vy = 0;
  t.telegraph = 0;
  spend(b, t, data.cost);
  t.state = S.startup;
  t.t = 1;
  t.moveStart = b.frame;
  t.resolved = 0;
  t.vulnRecovery = 0;
  emit(ev, b.frame, 'moveStart', i, M.pin);
}

function moveFor(dir: number, full: boolean): number {
  switch (dir) {
    case Dir.up: return full ? M.lunge : M.jab;
    case Dir.down: return full ? M.retreat : M.tuck;
    case Dir.left:
    case Dir.right: return full ? M.flank : M.step;
    default: return M.none;
  }
}

/** Swipe direction in world space points at the opponent's tip. */
function swipeTowardOpponent(t: Thumb, op: Thumb, dir: number): boolean {
  const [ux, uy] = dirVector(dir);
  return ux * t.side * (op.x - t.x) + uy * t.side * (op.y - t.y) > 0;
}

// ── per-frame phases ────────────────────────────────────────────────────────────────

interface Pre { canPin: boolean; incoming: boolean; pinning: boolean }

function bufferInput(b: Bout, i: number, byte: number, ev: SimEvent[] | null): void {
  const t = b.p[i]!;
  if (t.buf !== 0) {
    t.grip -= g(CONFIG.buffer.fumbleCost); // fumble (§4.8): mashing drains Grip
    emit(ev, b.frame, 'fumble', i);
  }
  t.buf = byte;
  t.bufAge = 0;
}

function intake(b: Bout, i: number, byteIn: number, pre: Pre, ev: SimEvent[] | null): void {
  const t = b.p[i]!;
  const op = b.p[1 - i]!;
  let byte = byteIn;
  if (byte === 0 && t.buf !== 0 && t.state === S.neutral) {
    byte = t.buf; // buffered input fires on the first actionable frame
    t.buf = 0;
  } else if (byte !== 0 && t.state === S.neutral) {
    t.buf = 0;
  }
  if (byte === 0) return;
  const inp = decodeInput(byte);

  if (pre.pinning) return; // from the start of the phase: P1's flick may just have ended the pin
  if (t.state === S.pinned) {
    if (inp.tap && inp.dir === Dir.up) flick(b, i, ev);
    return;
  }
  if (t.state === S.slipped) {
    if (inp.dir === Dir.down && !inp.full) t.slipTuck = CONFIG.moves.tuck.a; // only Tuck is allowed while Slipped
    return;
  }

  const free = t.state === S.neutral || t.state === S.active;
  if ((inp.tap && inp.dir === Dir.none) || (inp.dir === Dir.down && pre.canPin)) {
    if (pre.canPin && free) startPin(b, i, ev);
    else if (inp.tap && !free) bufferInput(b, i, byte, ev); // buffered like a swipe: fires if the ring is lit then
    return; // a tap with no ring lit does nothing
  }
  if (inp.dir === Dir.none || inp.dir > Dir.right) return;

  let move = moveFor(inp.dir, inp.full);
  if (pre.incoming && swipeTowardOpponent(t, op, inp.dir)) move = M.counter;

  if (t.state === S.neutral) {
    startMove(b, i, move, inp.dir, inp.level, 0, false, ev);
    return;
  }
  if (t.state === S.startup && HALF_MOVES.has(t.move)) {
    // Upgrade half → full (same direction, §5.2): elapsed startup carries over, pay the difference.
    if (inp.full && t.t <= CONFIG.upgradeWindowFrames && moveFor(inp.dir, false) === t.move && move !== M.counter) {
      const elapsed = t.t;
      const prevCost = MOVES[t.move]!.cost;
      const start = t.moveStart;
      startMove(b, i, move, inp.dir, inp.level, -prevCost, false, ev);
      t.t = elapsed;
      t.moveStart = start;
      return;
    }
    // Cancel (feint chain, §4.3).
    if (t.t <= CONFIG.cancel.windowFrames && t.cancels < CONFIG.cancel.maxChain) {
      const cancels = t.cancels + 1;
      startMove(b, i, move, inp.dir, inp.level, CONFIG.cancel.extraCost, move === M.lunge, ev);
      t.cancels = cancels;
      emit(ev, b.frame, 'cancel', i, move);
      return;
    }
  }
  bufferInput(b, i, byte, ev);
}

function useGrit(b: Bout, j: number, ev: SimEvent[] | null): void {
  const t = b.p[j]!;
  t.gritUsed = 1;
  t.gritReady = 0;
  t.grit = 0;
  t.gritWindow = CONFIG.grit.windowFrames;
  t.flickUsed = 0;
  emit(ev, b.frame, 'gritUsed', j);
}

const gritAvailable = (t: Thumb): boolean => t.gritReady === 1 && t.gritUsed === 0;

function fall(b: Bout, j: number, ev: SimEvent[] | null): void {
  const t = b.p[j]!;
  b.over = 1;
  b.winner = 1 - j;
  b.endReason = EndReason.fall;
  b.finish = t.opening;
  emit(ev, b.frame, 'boutEnd', 1 - j, EndReason.fall);
}

/** Kick-out flick by the pinned player j (§4.6.5–6). */
function flick(b: Bout, j: number, ev: SimEvent[] | null): void {
  const t = b.p[j]!;
  const i = 1 - j;
  const pinner = b.p[i]!;
  if (t.flickUsed) return;
  t.flickUsed = 1;
  const P = CONFIG.pin;
  const arc = idiv((t.pinT % P.arcPeriod) * 1000, P.arcPeriod);
  const wide = t.gritWindow > 0;
  const zone = wide ? CONFIG.grit.wideZonePermille : P.zoneBasePermille + idiv(P.zoneGripPermille * t.grip, g(100));
  const off2 = Math.abs(arc - 500) * 2; // distance from the zone center, doubled, in permille of the arc
  if (off2 <= zone) {
    const center = off2 * 1000 <= zone * style(t).reverseCenterPermille;
    if (!wide && center && t.gripAtPin > g(P.reverseMinGrip)) {
      reverse(b, j, i, ev);
      return;
    }
    // Escape.
    t.grip = Math.min(t.grip + g(P.kickGripGain), t.gripMax);
    damage(pinner, P.kickGripLoss);
    for (const th of [t, pinner]) {
      clearPin(th);
      th.move = M.none;
      th.opening = Opening.none;
      enter(th, S.reset, P.resetFrames);
      pushBack(th, P.kickPush);
    }
    emit(ev, b.frame, 'kickOut', j);
    return;
  }
  emit(ev, b.frame, 'kickOutMiss', j);
  if (wide) {
    t.gritWindow = 0; // the Grit flick missed: the count resumes
    if (t.beats >= P.beats) fall(b, j, ev);
  } else if (gritAvailable(t)) {
    useGrit(b, j, ev);
  }
}

/** The pinned player j turns the pin around: original pinner i is now pinned "at beat 2". */
function reverse(b: Bout, j: number, i: number, ev: SimEvent[] | null): void {
  const def = b.p[j]!;
  const pinner = b.p[i]!;
  clearPin(def);
  def.state = S.pinning;
  def.t = 0;
  def.move = M.none;
  landPinOn(b, i, CONFIG.pin.reverseStartBeats);
  pinner.opening = Opening.reversal;
  emit(ev, b.frame, 'reversal', j);
}

/** Thumb j becomes pinned (by 1 − j), with `beats` already counted. */
function landPinOn(b: Bout, j: number, beats: number): void {
  const t = b.p[j]!;
  const pinner = b.p[1 - j]!;
  clearPin(t);
  t.state = S.pinned;
  t.t = 0;
  t.move = M.none;
  t.buf = 0;
  t.slipTuck = 0;
  t.beats = beats;
  t.gripAtPin = t.grip;
  addGrit(t, CONFIG.grit.perPinned);
  pinner.state = S.pinning;
  pinner.t = 0;
  pinner.move = M.none;
  pinner.buf = 0;
  pinner.x = t.x;
  pinner.y = t.y;
  clampTip(pinner);
  b.hitstop = CONFIG.pin.landHitstop;
}

function advance(b: Bout, i: number, pinDue: boolean[], ev: SimEvent[] | null): void {
  const t = b.p[i]!;
  t.t++;
  if (t.slipTuck > 0) t.slipTuck--;
  if (t.buf !== 0 && ++t.bufAge > CONFIG.buffer.frames) t.buf = 0;

  switch (t.state) {
    case S.startup:
      if (t.t > t.ms) {
        if (t.move === M.pin) {
          pinDue[i] = true;
          t.t = t.ms;
        } else {
          t.state = S.active;
          t.t = 1;
          t.activeStart = b.frame;
        }
      }
      break;
    case S.active:
      if (t.t > t.ma) {
        if (t.resolved === 0 && (ATTACKS.has(t.move) || t.move === M.counter)) whiff(b, i, ev);
        else {
          t.resolved = 1;
          enter(t, S.recovery, MOVES[t.move]!.rHit);
        }
        t.t = 1;
      }
      break;
    case S.recovery:
    case S.staggered:
    case S.parried:
    case S.reset:
    case S.clashed:
      if (t.t > t.dur) toNeutral(t);
      break;
    case S.slipped:
      if (t.t > t.dur) {
        toNeutral(t);
        t.grip = Math.min(g(CONFIG.grip.slipRecoverGrip), t.gripMax);
      }
      break;
    case S.pinned: {
      const P = CONFIG.pin;
      t.pinT++;
      if (t.gritWindow > 0) {
        t.gritWindow--;
        if (t.gritWindow === 0 && t.beats >= P.beats) fall(b, i, ev);
        break;
      }
      const beatLen = (b.phase === Phase.sudden ? P.suddenBeatFrames : P.beatFrames) + style(b.p[1 - i]!).pinBeatExtra;
      if (++t.beatT >= beatLen) {
        t.beatT = 0;
        t.beats++;
        emit(ev, b.frame, 'beat', i, t.beats);
        if (t.beats >= P.beats) {
          if (gritAvailable(t)) useGrit(b, i, ev);
          else fall(b, i, ev);
        }
      }
      break;
    }
    default:
      break;
  }
}

function targetHeight(t: Thumb): number {
  switch (t.state) {
    case S.startup:
    case S.active: return MOVES[t.move]!.height;
    case S.pinning: return CONFIG.moves.pin.height;
    case S.staggered:
    case S.parried:
    case S.slipped:
    case S.pinned: return t.slipTuck > 0 ? CONFIG.moves.tuck.height : W.lowHeight;
    default: return W.restHeight;
  }
}

/** `opX`, `opY`: the opponent's tip before either thumb moved this frame. */
function moveTip(b: Bout, i: number, opX: number, opY: number): void {
  const t = b.p[i]!;
  if (t.state === S.active && t.resolved === 0) {
    const k = t.t;
    t.x += idiv(t.vx * k, t.ma) - idiv(t.vx * (k - 1), t.ma);
    t.y += idiv(t.vy * k, t.ma) - idiv(t.vy * (k - 1), t.ma);
    clampTip(t);
  } else if (t.state === S.startup && t.move === M.pin) {
    const dx = opX - t.x;
    const dy = opY - t.y;
    const d = isqrt(dx * dx + dy * dy);
    if (d > 0) {
      const m = Math.min(W.pinSnapPerFrame, d);
      t.x += idiv(dx * m, d);
      t.y += idiv(dy * m, d);
      clampTip(t);
    }
  }
  t.h = approach(t.h, targetHeight(t), W.heightRate);
}

/** Contact radius against `target` (smaller while it Tucks, §4.3). */
export function contactR(target: Thumb): number {
  const tucked = (target.state === S.active && target.move === M.tuck) || target.slipTuck > 0;
  return W.contactR + (tucked ? W.tuckContactBonus : 0);
}

function interactions(b: Bout, pinDue: boolean[], ev: SimEvent[] | null): void {
  const [a, c] = b.p;
  const F = b.frame;
  const sudden = b.phase === Phase.sudden;

  // 1. Clash / parry (§4.5).
  if (
    a.state === S.active && c.state === S.active && a.resolved === 0 && c.resolved === 0 &&
    CLASHABLE.has(a.move) && CLASHABLE.has(c.move) &&
    dist2(a.x, a.y, c.x, c.y) < W.contactR * W.contactR
  ) {
    const dot = a.vx * c.vx + a.vy * c.vy;
    const n2 = (a.vx * a.vx + a.vy * a.vy) * (c.vx * c.vx + c.vy * c.vy);
    const { dotNum, dotDen } = CONFIG.clash;
    if (dot < 0 && dot * dot * dotDen * dotDen > dotNum * dotNum * n2) {
      const C = CONFIG.clash;
      const ref0 = C.timingRef === 'moveStart' ? a.moveStart : a.activeStart;
      const ref1 = C.timingRef === 'moveStart' ? c.moveStart : c.activeStart;
      const d = ref1 - ref0;
      a.resolved = 1;
      c.resolved = 1;
      if (Math.abs(d) <= C.evenWindow) {
        for (const t of b.p) {
          damage(t, C.evenGrip);
          pushBack(t, C.evenPush);
          enter(t, S.clashed, C.evenRecovery);
        }
        b.hitstop = Math.max(b.hitstop, C.evenHitstop);
        emit(ev, F, 'clashEven', 0);
        emit(ev, F, 'clashEven', 1);
        if (sudden) {
          const ga = a.grip;
          const gc = c.grip;
          if (ga <= gc) a.grip = 0;
          if (gc <= ga) c.grip = 0;
        }
      } else {
        const w = d > 0 ? 1 : 0; // the later side met the attack: it wins
        const winner = b.p[w]!;
        const loser = b.p[1 - w]!;
        const loserMove = loser.move;
        damage(loser, C.parryGrip + style(winner).heavyExtra);
        enter(loser, S.parried, C.parryStun);
        loser.opening = Opening.parried;
        enter(winner, S.recovery, MOVES[winner.move]!.rHit);
        winner.vulnRecovery = 0;
        b.hitstop = Math.max(b.hitstop, C.parryHitstop);
        emit(ev, F, 'parry', w, loserMove);
        if (sudden) loser.grip = 0;
        // Reverse pin (b): parrying a Lunge that leaves the attacker Slipped (0 Grip) pins them at beat 2.
        if (loserMove === M.lunge && loser.grip <= 0) {
          loser.grip = 0;
          landPinOn(b, 1 - w, CONFIG.pin.reverseStartBeats);
          loser.opening = Opening.reversal;
          emit(ev, F, 'reversal', w);
          return;
        }
      }
    }
  }

  // 2. Hits (simultaneous: decided from the same snapshot, then applied).
  const hits: [boolean, boolean] = [false, false];
  for (let i = 0; i < 2; i++) {
    const t = b.p[i]!;
    const op = b.p[1 - i]!;
    if (t.state !== S.active || t.resolved !== 0 || !ATTACKS.has(t.move)) continue;
    if (op.state === S.pinned || op.state === S.pinning) continue;
    const r = contactR(op);
    hits[i] = dist2(t.x, t.y, op.x, op.y) < r * r;
  }
  const hitMoves = [a.move, c.move]; // a Press clears its target's move, so read both before applying
  for (let i = 0; i < 2; i++) {
    if (!hits[i]) continue;
    const t = b.p[i]!;
    const op = b.p[1 - i]!;
    const move = hitMoves[i]!;
    if (move === M.jab) {
      damage(op, CONFIG.hit.nudgeGrip);
      pushBack(op, CONFIG.hit.nudgePush);
      emit(ev, F, 'hitNudge', i);
    } else {
      damage(op, CONFIG.hit.pressGrip + style(t).heavyExtra);
      addGrit(op, CONFIG.grit.perPress);
      if (op.state !== S.slipped) { // a Slipped thumb is already down; the Press only costs Grip
        op.move = M.none;
        op.resolved = 1;
        enter(op, S.staggered, CONFIG.hit.pressStagger);
        op.opening = move === M.flank ? Opening.pressFlank : Opening.pressLunge;
      }
      emit(ev, F, 'hitPress', i, move);
    }
  }
  for (let i = 0; i < 2; i++) {
    if (!hits[i]) continue;
    const t = b.p[i]!;
    t.resolved = 1;
    t.vulnRecovery = 0;
    if (t.state === S.active) enter(t, S.recovery, MOVES[t.move]!.rHit);
  }

  // 3. Pins whose startup just finished (§4.6.3). Both landing at once cancels both.
  const lands: [boolean, boolean] = [false, false];
  for (let i = 0; i < 2; i++) {
    if (!pinDue[i]) continue;
    const t = b.p[i]!;
    const op = b.p[1 - i]!;
    lands[i] = t.state === S.startup && t.move === M.pin && isVulnerable(op) &&
      op.state !== S.pinned && op.state !== S.pinning &&
      dist2(t.x, t.y, op.x, op.y) <= W.pinR * W.pinR && t.h >= op.h;
  }
  if (lands[0] && lands[1]) lands[0] = lands[1] = false;
  for (let i = 0; i < 2; i++) {
    if (!pinDue[i]) continue;
    if (lands[i]) {
      landPinOn(b, 1 - i, 0);
      emit(ev, F, 'pinLanded', i);
    } else if (b.p[i]!.state === S.startup) {
      whiff(b, i, ev);
    }
  }
}

function upkeep(b: Bout, ev: SimEvent[] | null): void {
  const F = b.frame;
  const K = CONFIG.clock;
  for (let i = 0; i < 2; i++) {
    const t = b.p[i]!;
    const pinnedish = t.state === S.pinned || t.state === S.pinning;
    if (!pinnedish && t.state !== S.slipped) {
      if (t.stallWarn) t.grip -= CONFIG.grip.stallDrainPerFrame;
      else if (F - t.lastSpend >= K.regenDelay) t.grip += b.phase === Phase.opening ? K.regenPerFrame : K.lateRegenPerFrame;
    }
    if (t.grip > t.gripMax) t.grip = t.gripMax;
    if (t.grip <= 0 && t.state !== S.slipped && !pinnedish) {
      t.grip = 0;
      t.move = M.none;
      t.buf = 0;
      t.resolved = 1;
      enter(t, S.slipped, CONFIG.grip.slipFrames);
      t.opening = Opening.slip;
      emit(ev, F, 'slip', i);
    }
    if (t.grip < 0) t.grip = 0;
    if (t.gritUsed === 0 && t.gritReady === 0 && t.grit >= CONFIG.grit.max) {
      t.gritReady = 1;
      emit(ev, F, 'gritReady', i);
    }
    // Center line: tip past it counts for the bell tiebreak and clears the stall warning (§4.7, §4.8).
    if (t.y * t.side > 0) {
      t.centerFrames++;
      t.retreats = 0;
      t.stallWarn = 0;
    }
  }
  for (let j = 0; j < 2; j++) {
    const target = b.p[j]!;
    const lit = ringLit(b, 1 - j) ? 1 : 0;
    if (lit !== target.ring) {
      target.ring = lit;
      emit(ev, F, lit ? 'pinRingOn' : 'pinRingOff', j);
    }
  }
}

function bell(b: Bout, ev: SimEvent[] | null): void {
  const [a, c] = b.p;
  const margin = g(CONFIG.clock.bellGripMargin);
  b.over = 1;
  b.endReason = EndReason.bell;
  if (Math.abs(a.grip - c.grip) >= margin) {
    b.winner = a.grip > c.grip ? 0 : 1;
    b.bellRule = BellRule.grip;
  } else if (a.centerFrames !== c.centerFrames) {
    b.winner = a.centerFrames > c.centerFrames ? 0 : 1;
    b.bellRule = BellRule.center;
  } else {
    b.winner = 2;
    b.bellRule = BellRule.draw;
  }
  emit(ev, b.frame, 'bell', -1, b.bellRule);
  emit(ev, b.frame, 'boutEnd', b.winner === 2 ? -1 : b.winner, EndReason.bell);
}

/**
 * Advances the bout by one 60 Hz frame, mutating `b`. `in1`/`in2` are the players' 1-byte inputs in their own frames.
 * Prefer `step` unless you own the state (bots, the balance tool, rollback buffers).
 */
export function stepInPlace(b: Bout, in1: number, in2: number, ev: SimEvent[] | null = null): void {
  if (b.over) return;
  b.frame++;
  const F = b.frame;
  const K = CONFIG.clock;
  if (F === K.sweatyAt || F === K.suddenAt) {
    b.phase = F === K.sweatyAt ? Phase.sweaty : Phase.sudden;
    emit(ev, F, 'phaseChange', -1, b.phase);
  }
  const inputs = [in1 & 255, in2 & 255];

  if (b.hitstop > 0) {
    b.hitstop--;
    for (let i = 0; i < 2; i++) {
      const t = b.p[i]!;
      const inp = decodeInput(inputs[i]!);
      if (inputs[i] !== 0 && !inp.tap && inp.dir !== Dir.none && t.state !== S.pinned && t.state !== S.pinning && t.state !== S.slipped) {
        bufferInput(b, i, inputs[i]!, ev);
      }
    }
    if (F >= K.bellAt) bell(b, ev);
    return;
  }

  const pinDue = [false, false];
  advance(b, 0, pinDue, ev);
  advance(b, 1, pinDue, ev);
  if (b.over) return;

  const pre: [Pre, Pre] = [
    { canPin: ringLit(b, 0), incoming: incomingAttack(b.p[1]), pinning: b.p[0].state === S.pinning },
    { canPin: ringLit(b, 1), incoming: incomingAttack(b.p[0]), pinning: b.p[1].state === S.pinning },
  ];
  intake(b, 0, inputs[0]!, pre[0], ev);
  intake(b, 1, inputs[1]!, pre[1], ev);
  if (b.over) return;

  const { x: x0, y: y0 } = b.p[0];
  const { x: x1, y: y1 } = b.p[1];
  moveTip(b, 0, x1, y1);
  moveTip(b, 1, x0, y0);
  interactions(b, pinDue, ev);
  upkeep(b, ev);
  if (!b.over && F >= K.bellAt) bell(b, ev);
}

/** Pure step: returns a new state and the events of this frame (bible §4.1). */
export function step(b: Bout, in1: number, in2: number): { state: Bout; events: SimEvent[] } {
  const next = cloneBout(b);
  const events: SimEvent[] = [];
  stepInPlace(next, in1, in2, events);
  return { state: next, events };
}
