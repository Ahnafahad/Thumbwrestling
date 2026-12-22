// Bot brains (bible §8). Bots play through the same sim and the same 1-byte inputs as humans, and only perceive
// what a human could: the opponent is seen through a reaction delay (never its input before its startup shows),
// and their own thumb, Grip and the pin ring are read as the HUD shows them. Utility scoring picks a move every
// few frames; reflexes (counters, pins, kick-out flicks) run every frame but still through the delayed view.

import {
  CONFIG, Dir, FLICK, GRIP_SCALE, M, S, STYLES, STYLE_IDS, TAP, encodeInput, isVulnerable, randInt, rng,
  type Bout, type Thumb,
} from '../../sim/src/index.ts';

export type BotKind = 'coach' | 'hustler' | 'lightning' | 'professor';
export const BOT_KINDS: readonly BotKind[] = ['coach', 'hustler', 'lightning', 'professor'];

export interface Personality {
  /** reaction delay range in frames (perception of the opponent) */
  delay: [number, number];
  /** utility decision cadence range in frames */
  cadence: [number, number];
  /** chance to throw a Counter on seeing a Lunge / Flank startup */
  counterSkill: number;
  /** chance to throw a Counter on seeing a Jab startup too (over-reacting to feints) */
  jumpiness: number;
  aggression: number;
  /** chance a decision is a feint chain (half move cancelled into another) */
  feint: number;
  /** probability a decision is replaced by a random move */
  mistake: number;
  /** don't start costly moves below this Grip (points) during the Opening Clash */
  gripFloor: number;
  /** Opening Clash breather: below rest[0] Grip, stop spending until rest[1] (regen needs 30 idle frames) */
  rest: [number, number];
  /** kick-out flick timing error, ± frames */
  flickError: number;
  /** extra frames before reacting to a pin opening */
  pinHesitation: number;
  /** pattern reading (Professor) */
  markov: boolean;
}

export const PERSONALITIES: Record<BotKind, Personality> = {
  // Onboarding tutor: slow, forgiving, deliberately beatable (§10).
  coach: { delay: [24, 30], cadence: [8, 12], counterSkill: 0.15, jumpiness: 0, aggression: 0.35, feint: 0, mistake: 0.25, gripFloor: 15, rest: [35, 70], flickError: 8, pinHesitation: 6, markov: false },
  // Mind games: feints, baits Counters, punishes whiffs. Slow raw reactions (300–380 ms).
  hustler: { delay: [18, 23], cadence: [3, 5], counterSkill: 0.25, jumpiness: 0, aggression: 0.7, feint: 0.35, mistake: 0.05, gripFloor: 5, rest: [30, 70], flickError: 4, pinHesitation: 0, markov: false },
  // Fast reactions (190–240 ms), parries often. Over-reacts to Jab pressure and feints.
  lightning: { delay: [11, 14], cadence: [4, 6], counterSkill: 0.85, jumpiness: 0.6, aggression: 0.35, feint: 0, mistake: 0.05, gripFloor: 8, rest: [45, 85], flickError: 3, pinHesitation: 1, markov: false },
  // Pattern reader: order-2 Markov model of the opponent's moves, counters the likely next move after ~5 s.
  professor: { delay: [15, 19], cadence: [4, 6], counterSkill: 0.45, jumpiness: 0, aggression: 0.5, feint: 0.05, mistake: 0.05, gripFloor: 8, rest: [45, 85], flickError: 3, pinHesitation: 1, markov: true },
};

/** What the bot remembers about the opponent for one frame. */
interface Obs {
  frame: number;
  x: number;
  y: number;
  state: number;
  move: number;
  moveStart: number;
  vulnerable: boolean;
  grip: number;
}

export interface Bot {
  readonly kind: BotKind;
  readonly seat: 0 | 1;
  /** Call once per frame with the state BEFORE the frame is stepped; returns this frame's input byte. */
  input(b: Bout): number;
}

const HIST = 64;
const MOVE_COUNT = 8;
const W = CONFIG.world;

// Everything below reads CONFIG / STYLES when it is called, never at load time and never as a copied number, so the
// bots play whatever numbers are active (tools/lab runs them with proposals).

/** Grip a bot keeps in hand on top of a move's real cost before it plans that move. */
const RESERVE = { jab: 2, lunge: 5, flank: 3, step: 1, retreat: 2, feint: 4, closeIn: 2 } as const;
/** Aiming margins as a share of the contact distance, in sixteenths. */
const near = (sixteenths: number): number => (W.contactR * sixteenths) / 16;
/** Fractional swipe level that makes a move travel `travel` units. */
const levelOf = (m: { dispMin: number; dispMax: number }, travel: number): number => ((travel - m.dispMin) * 7) / (m.dispMax - m.dispMin);
const asLevel = (v: number): number => Math.min(7, Math.max(0, v || 0));
/** The resting thumbs do not face each other squarely, so a straight attack from the start position misses. */
const basesOffset = (): boolean => 2 * Math.abs(W.baseX) > near(9);

/** Where a move would leave my tip relative to the opponent, in my own frame. */
interface Reach { byte: number; lat: number; fwd: number; move: 'jab' | 'lunge' | 'flank' | 'step' }
function reach(move: Reach['move'], level: number, lat: number, fwd: number, lateralPct: number): Reach {
  const m = CONFIG.moves[move];
  const travel = m.dispMin + Math.trunc(((m.dispMax - m.dispMin) * level) / 7);
  const full = move === 'lunge' || move === 'flank';
  if (move === 'jab' || move === 'lunge') return { byte: encodeInput(Dir.up, full, level), lat, fwd: fwd - travel, move };
  const right = lat > 0;
  const side = Math.trunc((travel * lateralPct) / 100);
  return { byte: encodeInput(right ? Dir.right : Dir.left, full, level), lat: right ? lat - side : lat + side, fwd: fwd - m.arcForward * (move === 'flank' ? 1 : 0), move };
}
/** Closest the tips get while a move carries mine from (lat, fwd) to its end, assuming the opponent stays put. */
function closest(lat: number, fwd: number, to: Reach): number {
  const dx = to.lat - lat, dy = to.fwd - fwd;
  const len2 = dx * dx + dy * dy;
  const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(lat * dx + fwd * dy) / len2));
  return Math.sqrt((lat + dx * k) ** 2 + (fwd + dy * k) ** 2);
}
/** The swipe length of an attack that passes closest to the opponent, or null when none would touch. */
function aim(move: 'jab' | 'lunge' | 'flank', lat: number, fwd: number, lateralPct: number): Reach | null {
  let best: Reach | null = null, bestD = near(14);
  for (let level = 0; level <= 7; level++) {
    const to = reach(move, level, lat, fwd, lateralPct);
    const d = closest(lat, fwd, to);
    if (d < bestD) { best = to; bestD = d; }
  }
  return best;
}
/** The shortest Step or Jab after which a Lunge or Flank would connect; otherwise the longest one toward the opponent. */
function lineUp(lat: number, fwd: number, lateralPct: number): Reach {
  for (let level = 0; level <= 7; level++) for (const move of ['jab', 'step'] as const) {
    if (move === 'jab' && fwd <= 0) continue;
    const to = reach(move, level, lat, fwd, lateralPct);
    if (aim('lunge', to.lat, to.fwd, lateralPct) || aim('flank', to.lat, to.fwd, lateralPct)) return to;
  }
  return reach(Math.abs(lat) >= Math.abs(fwd) ? 'step' : 'jab', 7, lat, fwd, lateralPct);
}

export function createBot(kind: BotKind, seat: 0 | 1, seed: number, override: Partial<Personality> = {}): Bot {
  const P: Personality = { ...PERSONALITIES[kind], ...override };
  const next = rng(seed ^ (seat ? 0x9e3779b9 : 0x85ebca6b));
  const chance = (p: number) => next() % 10_000 < Math.round(p * 10_000);
  const hist: Obs[] = [];
  let delay = randInt(next, P.delay[0], P.delay[1]);
  let nextDecision = randInt(next, 1, P.cadence[1]);
  let lastSeenMoveStart = -1;
  let pendingFeint: { at: number; byte: number } | null = null;
  let resting = false;
  let flickAt = -1;
  let lastTap = -100;
  // Professor: order-2 transition counts over the opponent's observed moves.
  const markov = new Uint16Array(MOVE_COUNT * MOVE_COUNT * MOVE_COUNT);
  let prev1 = 0, prev2 = 0, observedMoves = 0;

  const observe = (op: Thumb, frame: number): Obs => ({
    frame, x: op.x, y: op.y, state: op.state, move: op.move, moveStart: op.moveStart, vulnerable: isVulnerable(op), grip: op.grip,
  });

  /** Opponent as seen `delay` frames ago (or the oldest memory). */
  const seen = (): Obs => hist[Math.max(0, hist.length - 1 - delay)]!;

  const predictNext = (): { move: number; conf: number } => {
    if (!P.markov || observedMoves < 6) return { move: -1, conf: 0 };
    const base = (prev2 * MOVE_COUNT + prev1) * MOVE_COUNT;
    let best = -1, bestN = 0, total = 0;
    for (let m = 0; m < MOVE_COUNT; m++) {
      const n = markov[base + m]!;
      total += n;
      if (n > bestN) { bestN = n; best = m; }
    }
    return total < 3 ? { move: -1, conf: 0 } : { move: best, conf: bestN / total };
  };

  function input(b: Bout): number {
    const F = b.frame + 1; // the frame this input will be applied to
    const me = b.p[seat];
    const op = b.p[1 - seat]!;
    hist.push(observe(op, b.frame));
    if (hist.length > HIST) hist.shift();
    if (F % 30 === 0) delay = randInt(next, P.delay[0], P.delay[1]);
    const o = seen();
    const side = me.side;
    const fwd = (o.y - me.y) * side; // opponent ahead of me (my frame)
    const lat = (o.x - me.x) * side; // opponent to my right (my frame)
    const d2 = fwd * fwd + lat * lat;

    // Track newly observed opponent moves (learning + reflex triggers).
    let newMove = -1;
    if (o.moveStart !== lastSeenMoveStart && (o.state === S.startup || o.state === S.active) && o.move >= 0) {
      lastSeenMoveStart = o.moveStart;
      newMove = o.move;
      if (P.markov) {
        markov[(prev2 * MOVE_COUNT + prev1) * MOVE_COUNT + o.move]!++;
        prev2 = prev1;
        prev1 = o.move;
        observedMoves++;
      }
    }

    // ── Pinned: time the kick-out flick on the arc (own HUD, no delay) ──
    if (me.state === S.pinned) {
      if (me.flickUsed) { flickAt = -1; return 0; }
      if (flickAt < 0) {
        // Aim at the next arc center (pinT ≡ 18 mod 36) at least a few frames ahead, with human error.
        const period = CONFIG.pin.arcPeriod;
        let target = me.pinT - (me.pinT % period) + period / 2;
        if (target <= me.pinT + 2) target += period;
        flickAt = target + randInt(next, -P.flickError, P.flickError);
      }
      if (me.pinT + 1 >= flickAt) { flickAt = -1; return FLICK; }
      return 0;
    }
    flickAt = -1;
    if (me.state === S.pinning) return 0;
    if (me.state === S.slipped) return o.state === S.active && d2 < near(30) ** 2 && chance(0.3) ? encodeInput(Dir.down, false, 3) : 0;

    // ── Scheduled follow-ups (feint chains, delayed reflexes) ──
    if (pendingFeint && F >= pendingFeint.at) {
      const byte = pendingFeint.byte;
      pendingFeint = null;
      return byte;
    }

    // ── Pin openings: tap when the ring is lit on what I see; also anticipate my own Press / Parry ──
    // Grip the HUD shows; a move whose cost reaches 0 would Slip me, so never start one (costs rise late).
    const costMul = b.phase >= 1 ? CONFIG.clock.sweatyCostNum / CONFIG.clock.sweatyCostDen : 1;
    const canPay = (cost: number) => me.grip / GRIP_SCALE > cost * costMul + 1;
    const free = me.state === S.neutral || me.state === S.active;
    const ringNear = o.vulnerable && d2 <= (W.pinR - 10) * (W.pinR - 10);
    // Own thumb only: my Lunge / Flank / Counter connected (non-vulnerable recovery), so an opening is coming.
    const myHitLanded = me.state === S.recovery && me.vulnRecovery === 0 && me.resolved === 1 &&
      (me.move === M.lunge || me.move === M.flank || me.move === M.counter) && me.t >= me.dur - 8;
    if (((ringNear && (free || me.state === S.recovery)) || myHitLanded) && canPay(CONFIG.moves.pin.cost)) {
      if (F - lastTap >= 6 && (P.pinHesitation === 0 || chance(1 / (1 + P.pinHesitation)))) {
        lastTap = F;
        return TAP;
      }
      return 0;
    }
    if (o.vulnerable && me.state === S.neutral && d2 > W.pinR * W.pinR && d2 < (W.pinR + CONFIG.moves.jab.dispMax + near(9)) ** 2 && canPay(CONFIG.moves.pin.cost + Math.max(CONFIG.moves.jab.cost, CONFIG.moves.step.cost) + RESERVE.closeIn)) {
      // close in on a vulnerable thumb: jab forward or step sideways toward it
      if (Math.abs(lat) > near(12)) return encodeInput(lat > 0 ? Dir.right : Dir.left, false, Math.trunc(asLevel(levelOf(CONFIG.moves.step, Math.abs(lat)))));
      return encodeInput(Dir.up, false, Math.trunc(asLevel(levelOf(CONFIG.moves.jab, fwd - W.contactR))));
    }

    // ── Reflex: counter a visible attack startup ──
    const offset = basesOffset();
    // With offset bases a straight attack from the side passes by; nobody parries thin air.
    const passesBy = offset && (newMove === M.jab || newMove === M.lunge) && Math.abs(lat) >= W.contactR;
    if (newMove >= 0 && me.state === S.neutral && !passesBy) {
      const big = newMove === M.lunge || newMove === M.flank;
      const pred = predictNext();
      const skill = resting && !big ? 0 : big ? (pred.move === newMove && pred.conf > 0.35 ? Math.max(P.counterSkill, 0.9) : P.counterSkill) : newMove === M.jab ? P.jumpiness : 0;
      if (skill > 0 && canPay(CONFIG.moves.counter.cost) && chance(skill)) return encodeInput(Dir.up, false, 4); // the sim makes it a Counter
      if (big && canPay(CONFIG.moves.tuck.cost) && chance(0.3)) return encodeInput(Dir.down, false, 4); // tuck under it
    }

    // Breather (Opening Clash only): Grip regenerates after 30 frames without spending, so a human pauses.
    const restUntil = Math.min(P.rest[1], me.gripMax / GRIP_SCALE);
    if (b.phase === 0 && !resting && CONFIG.clock.regenPerFrame > 0 && me.grip / GRIP_SCALE < P.rest[0]) resting = true;
    if (resting && (me.grip / GRIP_SCALE >= restUntil || b.phase !== 0)) resting = false;

    // ── Utility decision ──
    if (F < nextDecision || me.state !== S.neutral || resting) return 0;
    nextDecision = F + randInt(next, P.cadence[0], P.cadence[1]);
    const { jab, lunge, flank, step, retreat, tuck } = CONFIG.moves;
    if (chance(P.mistake) && canPay(Math.max(jab.cost, lunge.cost, flank.cost, step.cost, retreat.cost, tuck.cost))) {
      const dirs = [Dir.up, Dir.down, Dir.left, Dir.right];
      return chance(0.5) ? 0 : encodeInput(dirs[next() % 4]!, chance(0.4), randInt(next, 0, 7));
    }

    const grip = me.grip / GRIP_SCALE;
    const opGrip = o.grip / GRIP_SCALE;
    const framesLeft = CONFIG.clock.bellAt - F;
    const pred = predictNext();
    const center = me.y * side > 0;
    const leadingAtBell = framesLeft < 240 && (grip - opGrip >= CONFIG.clock.bellGripMargin || (Math.abs(grip - opGrip) < CONFIG.clock.bellGripMargin && me.centerFrames > op.centerFrames));

    const opBusy = o.state !== S.neutral; // opponent committed: safe moment to attack
    const lungeLevel = asLevel(Math.ceil(levelOf(lunge, fwd - near(12))));
    const jabLevel = asLevel(Math.ceil(levelOf(jab, fwd - near(13))));

    const opts: { byte: number; score: number; feint?: number }[] = [];
    const add = (byte: number, score: number, feint?: number) => opts.push({ byte, score: score + (next() % 1000) / 4000, feint });
    const inLunge = fwd > near(15) && fwd <= lunge.dispMax + near(14) && Math.abs(lat) < near(14);
    const inJab = fwd > 0 && fwd <= jab.dispMax + near(15) && Math.abs(lat) < near(15);
    // After 0:15 there is no regen to save for: the floor no longer applies (only "can I pay without slipping").
    const affordable = (cost: number) => canPay(cost) && (b.phase > 0 || grip - cost * costMul >= P.gripFloor);

    add(0, 0.25 + (CONFIG.clock.sweatyAt > F && grip < 70 ? 0.25 : 0) + (leadingAtBell ? 0.6 : 0));
    if (inJab && affordable(jab.cost + RESERVE.jab)) add(encodeInput(Dir.up, false, jabLevel), 0.35 + P.aggression * 0.5 + (opBusy ? 0.2 : 0));
    if (inLunge && affordable(lunge.cost + RESERVE.lunge)) {
      let s = P.aggression * 0.55 + (opBusy ? 0.45 : 0) + (opGrip < 25 ? 0.2 : 0);
      if (pred.move === M.retreat || pred.move === M.tuck || pred.move === M.step) s += 0.4 * pred.conf;
      if (pred.move === M.counter) s -= 0.6 * pred.conf;
      add(encodeInput(Dir.up, true, lungeLevel), s);
    }
    if (offset) {
      // The opponent rests off to one side: attack along the line that reaches it, or make the move that opens one.
      const pct = STYLES[STYLE_IDS[me.style]!].lateralDispPct;
      const side = aim('flank', lat, fwd, pct);
      if (side && affordable(flank.cost + RESERVE.flank)) add(side.byte, P.aggression * 0.55 + (opBusy ? 0.45 : 0) + (opGrip < 25 ? 0.2 : 0));
      if (!side && !inLunge && !inJab) {
        const to = lineUp(lat, fwd, pct);
        if (to.move === 'jab' ? affordable(jab.cost + RESERVE.jab) : canPay(step.cost + RESERVE.step)) add(to.byte, 0.3 + P.aggression * 0.3);
      }
    } else {
      if (!inJab && fwd > jab.dispMax + near(15) && affordable(jab.cost + RESERVE.jab)) add(encodeInput(Dir.up, false, 7), 0.3 + P.aggression * 0.3); // close distance
      if (Math.abs(lat) > near(9) && canPay(step.cost + RESERVE.step)) add(encodeInput(lat > 0 ? Dir.right : Dir.left, false, 4), 0.35);
      if (Math.abs(lat) < near(12) && inLunge && affordable(flank.cost + RESERVE.flank)) add(encodeInput(chance(0.5) ? Dir.left : Dir.right, true, 3), P.aggression * 0.25);
    }
    if ((pred.move === M.jab || pred.move === M.lunge) && canPay(tuck.cost)) add(encodeInput(Dir.down, false, 3), 0.3 + 0.5 * pred.conf);
    if (!center && me.retreats < 2 && d2 < near(26) ** 2 && canPay(retreat.cost + RESERVE.retreat)) add(encodeInput(Dir.down, true, 3), 0.15);
    if (P.feint > 0 && inLunge && affordable(step.cost + CONFIG.cancel.extraCost + lunge.cost + RESERVE.feint)) {
      // Feint chain: a half move cancelled within its first frames into a Lunge or a sidestep.
      add(encodeInput(Dir.left + (next() % 2), false, 2), P.feint, chance(0.5) ? encodeInput(Dir.up, true, lungeLevel) : encodeInput(Dir.down, false, 3));
    }

    let best = opts[0]!;
    for (const c of opts) if (c.score > best.score) best = c;
    if (best.feint !== undefined) pendingFeint = { at: F + randInt(next, 1, 2), byte: best.feint };
    return best.byte;
  }

  return { kind, seat, input };
}
