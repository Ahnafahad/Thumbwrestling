// Geometry feasibility: can thumbs touch, pin and reverse with the numbers in use right now, and how much room is
// there? Every answer comes from playing scripted lines through the real sim, so it includes move travel, reach
// limits, recovery times and snapping. "Not found" means none of the tested lines worked, not a proof.
import {
  CONFIG, Dir, FLICK, M, OPENING_NAMES, Phase, S, STYLES, TAP, cloneBout, createBout, encodeInput, g, isVulnerable, isqrt, ringLit, stepInPlace,
  type Bout, type Replay, type SimEvent, type StyleId,
} from '../../../packages/sim/src/index.ts';
import { setLeaf } from './numbers.ts';
import { configHash } from './proposal.ts';

type Seat = 0 | 1;
export interface Example { how: string; replay: Replay | null }
export interface AttackResult {
  id: string;
  name: string;
  /** room to spare per swipe level 0–7, straight from the start position (≥ 1 hits, ≤ 0 misses by that much or touches the edge) */
  neutral: number[];
  /** set-up moves needed before it can hit an idle opponent: 0, 1, 2, or null = not found */
  setupMoves: number | null;
  bestSpare: number;
  worked: number;
  tested: number;
  example: Example | null;
}
export interface OpeningResult {
  id: string;
  name: string;
  tested: number;
  worked: number;
  /** most vulnerable frames left when a pin landed */
  spareFrames: number;
  /** most distance left inside the pin ring at the moment of the tap */
  spareDistance: number;
  example: Example | null;
}
export interface SideResult { attacks: AttackResult[]; openings: OpeningResult[]; parryReversal: OpeningResult; crossesCenter: boolean }
export interface KickOutRow { sudden: boolean; grip: number; countFrames: number; escapeFrames: number; reversalFrames: number; firstEscape: number }
export interface GeometryReport {
  styles: [StyleId, StyleId];
  verdict: 'OK' | 'OK WITH WARNINGS' | 'BROKEN';
  problems: string[];
  warnings: string[];
  space: { baseGap: number; startGap: number; closestTips: number; contactR: number; contactSpare: number; pinR: number; pinSpare: number; largestBaseGap: number; pastCenter: number };
  sides: [SideResult, SideResult];
  sidesMatch: boolean;
  kickOut: KickOutRow[];
}

/** Below these the report calls a margin thin. */
const THIN_UNITS = 20;
const THIN_FRAMES = 3;

interface Swipe { name: string; byte: number }
const swipeOf = (name: string, dir: number, full: boolean, level: number): Swipe => ({ name: `${name} (level ${level})`, byte: encodeInput(dir, full, level) });
const LEVELS = [0, 1, 2, 3, 4, 5, 6, 7];
const COARSE = [0, 3, 7];
const ATTACKS = [
  { id: 'jab', name: 'Jab', dir: Dir.up, full: false },
  { id: 'lunge', name: 'Lunge', dir: Dir.up, full: true },
  { id: 'flankLeft', name: 'Flank left', dir: Dir.left, full: true },
  { id: 'flankRight', name: 'Flank right', dir: Dir.right, full: true },
] as const;
const SETUP_KINDS = [
  { name: 'Step left', dir: Dir.left, full: false }, { name: 'Step right', dir: Dir.right, full: false },
  { name: 'Jab', dir: Dir.up, full: false }, { name: 'Tuck', dir: Dir.down, full: false }, { name: 'Retreat', dir: Dir.down, full: true },
  { name: 'Flank left', dir: Dir.left, full: true }, { name: 'Flank right', dir: Dir.right, full: true },
] as const;
const SETUPS: Swipe[] = SETUP_KINDS.flatMap((k) => COARSE.map((l) => swipeOf(k.name, k.dir, k.full, l)));
/** One closing move after an opening appears (or none). */
const CLOSERS: (Swipe | null)[] = [null, ...[
  { name: 'Jab', dir: Dir.up, full: false }, { name: 'Step left', dir: Dir.left, full: false }, { name: 'Step right', dir: Dir.right, full: false }, { name: 'Lunge', dir: Dir.up, full: true },
].flatMap((k) => COARSE.map((l) => swipeOf(k.name, k.dir, k.full, l)))];

const gap = (b: Bout): number => {
  const [a, c] = b.p;
  const d2 = (a.x - c.x) ** 2 + (a.y - c.y) ** 2;
  const r = isqrt(d2);
  return r * r === d2 ? r : r + 1; // rounded up, so "spare" is never flattering
};

/** One scripted line: a bout plus the inputs that produced it, so any result can be exported as a replay. */
class Line {
  b: Bout;
  ev: SimEvent[] = [];
  inputs: [number[], number[]] = [[], []];
  /** false once the state was edited by hand (then inputs alone cannot reproduce it) */
  pure = true;
  readonly styles: [StyleId, StyleId];
  readonly seat: Seat;
  constructor(styles: [StyleId, StyleId], seat: Seat) { this.styles = styles; this.seat = seat; this.b = createBout({ styles }); }
  copy(): Line {
    const l = new Line(this.styles, this.seat);
    l.b = cloneBout(this.b); l.ev = [...this.ev]; l.inputs = [[...this.inputs[0]], [...this.inputs[1]]]; l.pure = this.pure;
    return l;
  }
  get me() { return this.b.p[this.seat]!; }
  get op() { return this.b.p[1 - this.seat]!; }
  tick(mine = 0, theirs = 0): void {
    const a = this.seat === 0 ? mine : theirs, c = this.seat === 0 ? theirs : mine;
    this.inputs[0].push(a); this.inputs[1].push(c);
    stepInPlace(this.b, a, c, this.ev);
  }
  /** Plays my swipe and waits until I can act again. */
  play(byte: number): void {
    this.tick(byte);
    for (let i = 0; i < 400 && !this.b.over && this.me.state !== S.neutral; i++) this.tick();
  }
  saw(type: SimEvent['type'], p: number): boolean { return this.ev.some((e) => e.type === type && e.p === p); }
  replay(): Replay | null {
    return this.pure ? { simVersion: CONFIG.simVersion, seed: 0, styles: this.styles, inputs: [Uint8Array.from(this.inputs[0]), Uint8Array.from(this.inputs[1])] } : null;
  }
}

/** Closest the tips get while my attack travels, if hits did not stop it. */
function closestApproach(from: Line, byte: number): number {
  const real = CONFIG.world.contactR;
  const l = from.copy();
  setLeaf('world.contactR', 0);
  try {
    let best = Infinity;
    l.tick(byte);
    for (let i = 0; i < 400 && !l.b.over && l.me.state !== S.neutral && l.me.state !== S.slipped; i++) {
      if (l.me.state === S.active) best = Math.min(best, gap(l.b));
      l.tick();
    }
    return best === Infinity ? gap(from.b) : best;
  } finally { setLeaf('world.contactR', real); }
}

interface Start { line: Line; names: string[] }
function setupLines(styles: [StyleId, StyleId], seat: Seat): Start[][] {
  const start: Start[] = [{ line: new Line(styles, seat), names: [] }];
  const rounds = [start];
  for (let n = 1; n <= 2; n++) {
    const next: Start[] = [];
    for (const s of rounds[n - 1]!) for (const m of SETUPS) {
      const line = s.line.copy();
      line.play(m.byte);
      // A set-up must leave the opponent alone, and me on my feet.
      if (line.b.over || line.op.state !== S.neutral || line.ev.some((e) => e.type === 'hitNudge' || e.type === 'hitPress' || e.type === 'slip')) continue;
      next.push({ line, names: [...s.names, m.name] });
    }
    rounds.push(next);
  }
  return rounds;
}

/** After an opening: tap on the first frame the ring lights; optionally close the distance once. */
function finish(from: Line, closer: Swipe | null): { spareFrames: number; spareDistance: number; line: Line } | null {
  const l = from.copy();
  let closed = closer === null;
  let sawOpening = false;
  let spareDistance = 0;
  for (let i = 0; i < 200 && !l.b.over; i++) {
    const open = isVulnerable(l.op);
    sawOpening ||= open;
    if (sawOpening && !open) return null;
    let mine = 0;
    if (l.b.hitstop === 0 && l.me.state !== S.startup) {
      if (ringLit(l.b, l.seat)) { mine = TAP; spareDistance = CONFIG.world.pinR - gap(l.b); }
      else if (open && !closed && l.me.state === S.neutral) { mine = closer!.byte; closed = true; }
    }
    const op = l.op;
    const limit = op.state === S.slipped ? CONFIG.grip.slipVulnerableFrames : op.dur;
    const spareFrames = limit - (op.t + 1);
    const seen = l.ev.length;
    l.tick(mine);
    if (l.ev.slice(seen).some((e) => e.type === 'pinLanded' && e.p === l.seat)) return { spareFrames, spareDistance, line: l };
  }
  return null;
}

type Opened = { line: Line; how: string };
function tryFinish(id: string, name: string, opened: Iterable<Opened>): OpeningResult {
  const r: OpeningResult = { id, name, tested: 0, worked: 0, spareFrames: -1, spareDistance: -1, example: null };
  for (const o of opened) {
    r.tested++;
    let won = false;
    for (const c of CLOSERS) {
      const f = finish(o.line, c);
      if (!f) continue;
      won = true;
      r.spareDistance = Math.max(r.spareDistance, f.spareDistance);
      if (f.spareFrames > r.spareFrames) {
        r.spareFrames = f.spareFrames;
        r.example = { how: `${o.how} → ${c ? `${c.name} → ` : ''}Pin`, replay: f.line.replay() };
      }
      if (c === null) break; // closing in is only needed when the direct pin fails
    }
    if (won) r.worked++;
  }
  return r;
}

const opens = (l: Line, id: string): boolean => isVulnerable(l.op) && OPENING_NAMES[l.op.opening] === id;

/** Plays both scripts (frame → byte) until the wanted opening appears on the opponent. */
function* openedBy(id: string, start: Start, mine: Map<number, Swipe>, theirs: Map<number, Swipe>, frames = 70): Generator<Opened> {
  const l = start.line.copy();
  const lastInput = Math.max(...mine.keys(), ...theirs.keys());
  for (let f = 0; f < frames && !l.b.over; f++) {
    if (f > lastInput && l.me.state === S.neutral && l.op.state === S.neutral && l.b.hitstop === 0) return; // nothing left to happen
    l.tick(mine.get(f)?.byte, theirs.get(f)?.byte);
    if (opens(l, id)) {
      const say = (who: string, m: Map<number, Swipe>) => [...m].map(([at, s]) => `${who} ${s.name} at frame ${at + 1}`);
      yield { line: l, how: [...start.names, ...say('they', theirs), ...say('I', mine)].join(', ') };
      return;
    }
  }
}

function testSide(styles: [StyleId, StyleId], seat: Seat): SideResult {
  const rounds = setupLines(styles, seat);
  const neutral = rounds[0]![0]!;
  const R = CONFIG.world.contactR;
  const hits = new Map<string, Opened[]>([['pressLunge', []], ['pressFlank', []]]);

  const attacks = ATTACKS.map((a): AttackResult => {
    const spare = (s: Start, l: number) => R - closestApproach(s.line, encodeInput(a.dir, a.full, l));
    const res: AttackResult = { id: a.id, name: a.name, neutral: LEVELS.map((l) => spare(neutral, l)), setupMoves: null, bestSpare: -Infinity, worked: 0, tested: 0, example: null };
    for (let n = 0; n <= 2 && res.setupMoves === null; n++) {
      res.worked = res.tested = 0;
      for (const s of rounds[n]!) for (const level of n === 0 ? LEVELS : COARSE) {
        const sp = spare(s, level);
        res.tested++;
        const better = sp > res.bestSpare;
        if (better) res.bestSpare = sp;
        if (sp <= 0) continue;
        const l = s.line.copy();
        l.tick(encodeInput(a.dir, a.full, level));
        for (let i = 0; i < 100 && !l.saw('hitNudge', seat) && !l.saw('hitPress', seat) && l.me.state !== S.neutral; i++) l.tick();
        if (!l.saw('hitNudge', seat) && !l.saw('hitPress', seat)) continue;
        res.setupMoves = n;
        res.worked++;
        const how = [...s.names, `${a.name} (level ${level})`].join(' → ');
        if (better || !res.example) res.example = { how, replay: l.replay() };
        if (a.id !== 'jab') hits.get(a.id === 'lunge' ? 'pressLunge' : 'pressFlank')!.push({ line: l, how });
      }
    }
    return res;
  });

  const swipes = (dir: number, full: boolean, name: string, levels = LEVELS) => levels.map((l) => swipeOf(name, dir, full, l));
  const dodges: (Swipe | null)[] = [null, ...SETUPS.filter((s) => !s.name.startsWith('Flank'))];
  const theirLunges = swipes(Dir.up, true, 'Lunge');
  const theirFlanks = [...swipes(Dir.left, true, 'Flank left', COARSE), ...swipes(Dir.right, true, 'Flank right', COARSE)];
  const at = (f: number, s: Swipe | null) => new Map(s ? [[f, s]] : []);

  /** From the start position first; if that never shows the opening, again after one set-up move of mine. */
  function* fromAnywhere(lines: (s: Start) => Generator<Opened>): Generator<Opened> {
    let seen = false;
    for (const o of lines(neutral)) { seen = true; yield o; }
    if (!seen) for (const s of rounds[1]!) yield* lines(s);
  }
  function* whiffs(id: string, theirs: Swipe[], s: Start): Generator<Opened> {
    for (const t of theirs) for (const d of dodges) for (let f = 0; f <= (d ? 18 : 0); f += 3) yield* openedBy(id, s, at(f, d), at(0, t));
  }
  function* counterWhiffs(s: Start): Generator<Opened> {
    // My Jab baits the Counter, then I pull out of it with a cancel (or it simply falls short).
    for (const j of swipes(Dir.up, false, 'Jab', COARSE)) for (const out of [null, ...SETUPS.filter((x) => /Step|Tuck/.test(x.name))]) for (let f = 1; f <= 6; f++) {
      const mine = at(0, j);
      if (out) mine.set(2, out);
      yield* openedBy('whiffCounter', s, mine, at(f, swipeOf('swipe up (Counter)', Dir.up, false, 4)));
    }
  }
  function* pinWhiffs(s: Start): Generator<Opened> {
    const tap: Swipe = { name: 'Pin', byte: TAP };
    for (const l of swipes(Dir.up, true, 'Lunge', COARSE)) for (const d of dodges) for (let f = 18; f <= 44; f += 2) {
      const theirs = at(f, tap);
      if (d) theirs.set(8, d);
      yield* openedBy('whiffPin', s, at(0, l), theirs);
    }
  }
  function* parries(s: Start): Generator<Opened> {
    for (const t of [...theirLunges, ...theirFlanks, ...swipes(Dir.up, false, 'Jab')]) for (let f = 1; f <= 20; f++) {
      yield* openedBy('parried', s, at(f, swipeOf('swipe up (Counter)', Dir.up, false, 4)), at(0, t));
    }
  }
  function* slips(): Generator<Opened> {
    for (const s of [...rounds[0]!, ...rounds[1]!]) {
      const line = s.line.copy();
      line.pure = false;
      line.op.grip = 0;
      line.tick();
      if (opens(line, 'slip')) yield { line, how: [...s.names, 'they run out of Grip'].join(', ') };
    }
  }

  // Reversal by parry (§4.6.6 b): their Lunge is parried while their Grip is so low that the Parry empties it.
  const parryReversal: OpeningResult = { id: 'parryReversal', name: 'Reversal by Parry (tired attacker)', tested: 0, worked: 0, spareFrames: -1, spareDistance: -1, example: null };
  for (const s of [neutral, ...rounds[1]!]) for (const t of s === neutral || parryReversal.worked === 0 ? theirLunges : []) for (let f = 1; f <= 20; f++) {
    const l = s.line.copy();
    l.pure = false;
    l.op.grip = g(CONFIG.moves.lunge.cost + 1);
    l.op.lastSpend = l.b.frame;
    parryReversal.tested++;
    for (let k = 0; k < 45 && !l.b.over; k++) l.tick(k === f ? encodeInput(Dir.up, false, 4) : 0, k === 0 ? t.byte : 0);
    if (!l.saw('reversal', seat)) continue;
    parryReversal.worked++;
    parryReversal.example ??= { how: `${s.names.map((n) => `I ${n}, `).join('')}they ${t.name} with ${CONFIG.moves.lunge.cost + 1} Grip, I swipe up at frame ${f + 1}`, replay: null };
  }

  let crossesCenter = false;
  for (const a of ATTACKS) for (const s of [...rounds[0]!, ...rounds[1]!]) {
    if (crossesCenter) break;
    const l = s.line.copy();
    l.play(encodeInput(a.dir, a.full, 7));
    crossesCenter = l.me.centerFrames > 0;
  }

  return {
    attacks,
    openings: [
      tryFinish('pressLunge', 'after my Lunge lands (Press)', hits.get('pressLunge')!),
      tryFinish('pressFlank', 'after my Flank lands (Press)', hits.get('pressFlank')!),
      tryFinish('parried', 'after my Parry', fromAnywhere(parries)),
      tryFinish('whiffLunge', 'after their Lunge misses', fromAnywhere((s) => whiffs('whiffLunge', theirLunges, s))),
      tryFinish('whiffFlank', 'after their Flank misses', fromAnywhere((s) => whiffs('whiffFlank', theirFlanks, s))),
      tryFinish('whiffCounter', 'after their Counter misses', fromAnywhere(counterWhiffs)),
      tryFinish('whiffPin', 'after their Pin misses', fromAnywhere(pinWhiffs)),
      tryFinish('slip', 'when they Slip (0 Grip)', slips()),
    ],
    parryReversal,
    crossesCenter,
  };
}

/** What a flick does on every frame of a pin, for one Grip level. */
function kickOutRow(styles: [StyleId, StyleId], sudden: boolean, grip: number): KickOutRow {
  const start = createBout({ styles, gritUsed: [true, true] }); // Grit off: this measures the plain flick
  start.phase = sudden ? Phase.sudden : Phase.opening;
  const pinner = start.p[0], def = start.p[1];
  // Hand-placed: P1 one frame from landing a pin on an open P2 right in front of it.
  Object.assign(def, { state: S.staggered, t: 1, dur: 500, x: pinner.x, y: pinner.y, h: 0, grip: g(grip), gripMax: Math.max(def.gripMax, g(grip)) });
  Object.assign(pinner, { state: S.startup, move: M.pin, ms: 1, t: 1, h: 1000 });
  stepInPlace(start, 0, 0);
  const row: KickOutRow = { sudden, grip, countFrames: 0, escapeFrames: 0, reversalFrames: 0, firstEscape: -1 };
  if (def.state !== S.pinned) return row;
  while (start.hitstop > 0) stepInPlace(start, 0, 0);
  while (!start.over && row.countFrames < 5000 && start.frame < CONFIG.clock.bellAt - 1) {
    row.countFrames++;
    const b = cloneBout(start);
    const ev: SimEvent[] = [];
    stepInPlace(b, 0, FLICK, ev);
    const out = ev.some((e) => e.type === 'kickOut'), rev = ev.some((e) => e.type === 'reversal');
    if (out || rev) { if (row.firstEscape < 0) row.firstEscape = row.countFrames; row.escapeFrames++; }
    if (rev) row.reversalFrames++;
    stepInPlace(start, 0, 0);
  }
  return row;
}

const done = new Map<string, GeometryReport>();

/** Checks the numbers in use right now (once per set of numbers). Wrap in `withProposal` to check a proposal. */
export function checkGeometry(styles: [StyleId, StyleId] = ['classic', 'classic']): GeometryReport {
  const key = `${configHash()} ${styles.join(' ')}`;
  let r = done.get(key);
  if (!r) done.set(key, (r = runChecks(styles)));
  return r;
}

function runChecks(styles: [StyleId, StyleId]): GeometryReport {
  const W = CONFIG.world;
  const start = createBout({ styles });
  const dist = (dx: number, dy: number) => Math.ceil(Math.sqrt(dx * dx + dy * dy)); // report only, never fed to the sim
  const baseGap = dist(2 * W.baseX, 2 * W.baseY);
  const closestTips = Math.max(0, baseGap - 2 * W.reach);
  const sides: [SideResult, SideResult] = [testSide(styles, 0), testSide(styles, 1)];
  const strip = (s: SideResult) => JSON.stringify(s, (k, v: unknown) => (k === 'example' ? undefined : v));
  const defenderMax = STYLES[styles[1]].maxGrip;
  const kickOut = [false, true].flatMap((sudden) => [100, 75, 51, 50, 25, 5].filter((p) => p <= defenderMax).map((p) => kickOutRow(styles, sudden, p)));
  const problems: string[] = [], warnings: string[] = [];
  const space = {
    baseGap, startGap: gap(start), closestTips, contactR: W.contactR, contactSpare: W.contactR - closestTips,
    pinR: W.pinR, pinSpare: W.pinR - closestTips, largestBaseGap: 2 * W.reach + W.contactR - 1, pastCenter: W.reach - W.baseY,
  };

  if (space.contactSpare <= 0) problems.push(`Thumbs can never touch: at full stretch the tips are still ${closestTips} units apart and contact needs less than ${W.contactR}. The gap between bases (${baseGap}) must be at most ${space.largestBaseGap}, or reach must grow.`);
  if (space.pastCenter <= 0) problems.push(`Nobody can cross the center line: it is ${W.baseY} units from the base and reach is ${W.reach}. The stall warning could never clear and the center tiebreak could never score.`);
  sides.forEach((s, i) => {
    if (i === 1 && strip(sides[0]) === strip(sides[1])) return;
    const who = strip(sides[0]) === strip(sides[1]) ? '' : `P${i + 1}: `;
    if (space.contactSpare > 0) {
      if (s.attacks.every((a) => a.setupMoves === null)) problems.push(`${who}No attack reaches an idle opponent, even after two set-up moves.`);
      else for (const a of s.attacks) {
        if (a.setupMoves === null) warnings.push(`${who}${a.name} never reached an idle opponent in ${a.tested} tested lines (closest: ${-a.bestSpare} units short).`);
        else if (a.setupMoves > 0) warnings.push(`${who}${a.name} cannot hit from the start position (best level is ${-Math.max(...a.neutral)} units short); it needs ${a.setupMoves} set-up move${a.setupMoves > 1 ? 's' : ''}.`);
        else if (a.bestSpare < THIN_UNITS) warnings.push(`${who}${a.name} only just reaches: ${a.bestSpare} units to spare at best.`);
      }
      if (space.pastCenter > 0 && !s.crossesCenter) warnings.push(`${who}No single attack crossed the center line in the tested lines.`);
    }
    if (s.openings.every((o) => o.worked === 0)) problems.push(`${who}No opening leads to a pin.`);
    else for (const o of s.openings) {
      if (o.tested === 0) warnings.push(`${who}Never saw the opening "${o.name}" in the tested lines.`);
      else if (o.worked === 0) warnings.push(`${who}No pin lands ${o.name} (${o.tested} lines tested).`);
      else if (o.spareFrames < THIN_FRAMES) warnings.push(`${who}A pin ${o.name} needs near-perfect timing: ${o.spareFrames} frame${o.spareFrames === 1 ? '' : 's'} to spare at best.`);
    }
    if (s.parryReversal.worked === 0) warnings.push(`${who}The reversal by Parry (a tired Lunge gets parried) never happened in ${s.parryReversal.tested} tested lines.`);
  });
  for (const sudden of [false, true]) {
    const rows = kickOut.filter((k) => k.sudden === sudden);
    const when = sudden ? 'in Sudden Grip' : 'before Sudden Grip';
    const none = rows.filter((k) => k.escapeFrames === 0);
    if (none.length === rows.length) problems.push(`Nobody can kick out ${when}: the arc never passes the sweet zone before the count ends.`);
    else if (none.length) warnings.push(`No kick-out ${when} at Grip ${none.map((k) => k.grip).join(', ')}.`);
    if (rows.every((k) => k.reversalFrames === 0)) warnings.push(`No kick-out reversal is possible ${when} at any tested Grip.`);
  }
  if (sides.every((s) => s.parryReversal.worked === 0) && kickOut.every((k) => k.reversalFrames === 0)) problems.push('No reversal of any kind is possible.');

  return { styles, verdict: problems.length ? 'BROKEN' : warnings.length ? 'OK WITH WARNINGS' : 'OK', problems, warnings, space, sides, sidesMatch: strip(sides[0]) === strip(sides[1]), kickOut };
}

const ms = (f: number) => `${Math.round((f * 1000) / CONFIG.fps)} ms`;
const share = (a: number, b: number) => (b ? `${a} of ${b} (${Math.round((a / b) * 100)}%)` : 'none seen');

export function renderGeometry(r: GeometryReport): string {
  const L: string[] = [];
  const s = r.space;
  L.push(`**Verdict: ${r.verdict}** (${r.styles.join(' vs ')})`, '');
  for (const p of r.problems) L.push(`- **Problem:** ${p}`);
  for (const w of r.warnings) L.push(`- Warning: ${w}`);
  if (r.problems.length + r.warnings.length) L.push('');
  L.push('**Space** (units)', '', '| | Value | Room to spare |', '|---|---|---|');
  L.push(`| Gap between bases | ${s.baseGap} | touching is possible up to ${s.largestBaseGap} |`);
  L.push(`| Gap between tips at the start | ${s.startGap} | |`);
  L.push(`| Closest the tips can get | ${s.closestTips} | contact: ${s.contactSpare} (needs < ${s.contactR}) · pin ring: ${s.pinSpare} (needs ≤ ${s.pinR}) |`);
  L.push(`| Farthest past the center line | ${s.pastCenter} | needs > 0 |`, '');
  const sides = r.sidesMatch ? [r.sides[0]] : r.sides;
  if (r.sidesMatch) L.push('Both sides get exactly the same results, so the tables below hold for P1 and P2 (left and right are each player\'s own).', '');
  sides.forEach((side, i) => {
    const who = r.sidesMatch ? '' : ` (P${i + 1})`;
    L.push(`**Contact against an idle opponent${who}**`, '', '| Attack | From the start position, by swipe length 0–7 | Set-up moves needed | Best spare | Lines that hit (with that many set-ups) | Example |', '|---|---|---|---|---|---|');
    for (const a of side.attacks) L.push(`| ${a.name} | ${a.neutral.map((v) => (v > 0 ? `**+${v}**` : String(v))).join(' ')} | ${a.setupMoves ?? 'not found'} | ${a.bestSpare} | ${share(a.worked, a.tested)} | ${a.example?.how ?? '—'} |`);
    L.push('', 'Bold = hits, with that many units to spare. Negative = misses by that much.', '');
    L.push(`**Pins${who}**`, '', '| Opening | Tested lines that end in a pin | Best spare time | Best spare distance | Easiest line |', '|---|---|---|---|---|');
    for (const o of side.openings) L.push(`| ${o.name} | ${share(o.worked, o.tested)} | ${o.worked ? `${o.spareFrames} f (${ms(o.spareFrames)})` : '—'} | ${o.worked ? o.spareDistance : '—'} | ${o.example?.how ?? '—'} |`);
    const p = side.parryReversal;
    L.push('', `**Reversal by Parry${who}:** ${share(p.worked, p.tested)} tested lines${p.example ? `; for example ${p.example.how}` : ''}.`, '');
  });
  L.push('**Kick-out and reversal window** (frames of the count on which a flick works; Grit off)', '', '| Phase | Grip | Count | Frames that escape | of which reverse | First chance |', '|---|---|---|---|---|---|');
  for (const k of r.kickOut) L.push(`| ${k.sudden ? 'Sudden Grip' : 'normal'} | ${k.grip} | ${k.countFrames} f | ${k.escapeFrames} f (${ms(k.escapeFrames)}) | ${k.reversalFrames} f | ${k.firstEscape < 0 ? '—' : `frame ${k.firstEscape}`} |`);
  L.push('', 'The search tries set-up moves, dodges and timings in steps, then taps on the first frame the ring lights. "Not found" means no tested line worked.');
  return L.join('\n');
}
