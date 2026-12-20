// Bot brains (bible §8). Bots play through the same sim and the same 1-byte inputs as humans, and only perceive
// what a human could: the opponent is seen through a reaction delay (never its input before its startup shows),
// and their own thumb, Grip and the pin ring are read as the HUD shows them. Utility scoring picks a move every
// few frames; reflexes (counters, pins, kick-out flicks) run every frame but still through the delayed view.

import {
  CONFIG, Dir, FLICK, M, S, TAP, encodeInput, isVulnerable, randInt, rng,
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
    if (me.state === S.slipped) return o.state === S.active && d2 < 300 * 300 && chance(0.3) ? encodeInput(Dir.down, false, 3) : 0;

    // ── Scheduled follow-ups (feint chains, delayed reflexes) ──
    if (pendingFeint && F >= pendingFeint.at) {
      const byte = pendingFeint.byte;
      pendingFeint = null;
      return byte;
    }

    // ── Pin openings: tap when the ring is lit on what I see; also anticipate my own Press / Parry ──
    // Grip the HUD shows; a move whose cost reaches 0 would Slip me, so never start one (costs ×1.5 late).
    const costMul = b.phase >= 1 ? 1.5 : 1;
    const canPay = (cost: number) => me.grip / 600 > cost * costMul + 1;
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
    if (o.vulnerable && me.state === S.neutral && d2 > W.pinR * W.pinR && d2 < 520 * 520 && canPay(CONFIG.moves.pin.cost + 6)) {
      // close in on a vulnerable thumb: jab forward or step sideways toward it
      if (Math.abs(lat) > 120) return encodeInput(lat > 0 ? Dir.right : Dir.left, false, Math.min(7, Math.max(0, ((Math.abs(lat) - 120) * 7) / 100 | 0)));
      return encodeInput(Dir.up, false, Math.min(7, Math.max(0, ((fwd - 160 - 120) * 7) / 100 | 0)));
    }

    // ── Reflex: counter a visible attack startup ──
    if (newMove >= 0 && me.state === S.neutral) {
      const big = newMove === M.lunge || newMove === M.flank;
      const pred = predictNext();
      const skill = resting && !big ? 0 : big ? (pred.move === newMove && pred.conf > 0.35 ? Math.max(P.counterSkill, 0.9) : P.counterSkill) : newMove === M.jab ? P.jumpiness : 0;
      if (skill > 0 && canPay(CONFIG.moves.counter.cost) && chance(skill)) return encodeInput(Dir.up, false, 4); // the sim makes it a Counter
      if (big && canPay(CONFIG.moves.tuck.cost) && chance(0.3)) return encodeInput(Dir.down, false, 4); // tuck under it
    }

    // Breather (Opening Clash only): Grip regenerates after 30 frames without spending, so a human pauses.
    if (b.phase === 0 && !resting && me.grip / 600 < P.rest[0]) resting = true;
    if (resting && (me.grip / 600 >= P.rest[1] || b.phase !== 0)) resting = false;

    // ── Utility decision ──
    if (F < nextDecision || me.state !== S.neutral || resting) return 0;
    nextDecision = F + randInt(next, P.cadence[0], P.cadence[1]);
    if (chance(P.mistake) && canPay(CONFIG.moves.lunge.cost)) {
      const dirs = [Dir.up, Dir.down, Dir.left, Dir.right];
      return chance(0.5) ? 0 : encodeInput(dirs[next() % 4]!, chance(0.4), randInt(next, 0, 7));
    }

    const grip = me.grip / 600;
    const opGrip = o.grip / 600;
    const framesLeft = CONFIG.clock.bellAt - F;
    const pred = predictNext();
    const center = me.y * side > 0;
    const leadingAtBell = framesLeft < 240 && (grip - opGrip >= 3 || (Math.abs(grip - opGrip) < 3 && me.centerFrames > op.centerFrames));

    const jabDisp = CONFIG.moves.jab.dispMax;
    const lungeMin = CONFIG.moves.lunge.dispMin, lungeMax = CONFIG.moves.lunge.dispMax;
    const opBusy = o.state !== S.neutral; // opponent committed: safe moment to attack
    const lungeLevel = Math.min(7, Math.max(0, Math.ceil(((fwd - 120 - lungeMin) * 7) / (lungeMax - lungeMin))));
    const jabLevel = Math.min(7, Math.max(0, Math.ceil(((fwd - 130 - CONFIG.moves.jab.dispMin) * 7) / (jabDisp - CONFIG.moves.jab.dispMin))));

    const opts: { byte: number; score: number; feint?: number }[] = [];
    const add = (byte: number, score: number, feint?: number) => opts.push({ byte, score: score + (next() % 1000) / 4000, feint });
    const inLunge = fwd > 150 && fwd <= lungeMax + 140 && Math.abs(lat) < 140;
    const inJab = fwd > 0 && fwd <= jabDisp + 150 && Math.abs(lat) < 150;
    // After 0:15 there is no regen to save for: the floor no longer applies (only "can I pay without slipping").
    const affordable = (cost: number) => canPay(cost) && (b.phase > 0 || grip - cost * costMul >= P.gripFloor);

    add(0, 0.25 + (CONFIG.clock.sweatyAt > F && grip < 70 ? 0.25 : 0) + (leadingAtBell ? 0.6 : 0));
    if (inJab && affordable(6)) add(encodeInput(Dir.up, false, jabLevel), 0.35 + P.aggression * 0.5 + (opBusy ? 0.2 : 0));
    if (inLunge && affordable(18)) {
      let s = P.aggression * 0.55 + (opBusy ? 0.45 : 0) + (opGrip < 25 ? 0.2 : 0);
      if (pred.move === M.retreat || pred.move === M.tuck || pred.move === M.step) s += 0.4 * pred.conf;
      if (pred.move === M.counter) s -= 0.6 * pred.conf;
      add(encodeInput(Dir.up, true, lungeLevel), s);
    }
    if (!inJab && fwd > jabDisp + 150 && affordable(6)) add(encodeInput(Dir.up, false, 7), 0.3 + P.aggression * 0.3); // close distance
    if (Math.abs(lat) > 90 && canPay(5)) add(encodeInput(lat > 0 ? Dir.right : Dir.left, false, 4), 0.35);
    if (Math.abs(lat) < 120 && inLunge && affordable(12)) add(encodeInput(chance(0.5) ? Dir.left : Dir.right, true, 3), P.aggression * 0.25);
    if ((pred.move === M.jab || pred.move === M.lunge) && canPay(4)) add(encodeInput(Dir.down, false, 3), 0.3 + 0.5 * pred.conf);
    if (!center && me.retreats < 2 && d2 < 260 * 260 && canPay(8)) add(encodeInput(Dir.down, true, 3), 0.15);
    if (P.feint > 0 && inLunge && affordable(25)) {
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
