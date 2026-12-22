// The catalogue of every tunable number: what it means, its unit, and the widest value the lab lets you try.
// The ranges are safety limits (integers stay exact, bouts stay ≤ 30 s, nothing divides by zero). They are NOT
// design advice, and nothing here changes a shipped value: those live in packages/sim/src/config.ts only.
import { CONFIG, STYLES } from '../../../packages/sim/src/index.ts';

export type Leaf = number | boolean | string;
export interface Spec {
  /** what it does, in designer words */
  text: string;
  unit: string;
  min?: number;
  max?: number;
  /** allowed words for text values */
  oneOf?: readonly string[];
  /** set when proposals may not change it */
  locked?: string;
}

const n = (min: number, max: number, unit: string, text: string): Spec => ({ min, max, unit, text });
const flag = (text: string): Spec => ({ unit: 'true/false', text });

const MOVE_FIELDS: Record<string, Spec> = {
  s: n(1, 60, 'frames', 'startup: frames of wind-up before it can hit'),
  a: n(1, 60, 'frames', 'active: frames during which the thumb travels and can hit'),
  rWhiff: n(1, 120, 'frames', 'recovery after missing'),
  rHit: n(1, 120, 'frames', 'recovery after hitting (or after a clean non-attack move)'),
  cost: n(0, 100, 'Grip', 'Grip spent to start the move'),
  dispMin: n(0, 1500, 'units', 'distance travelled by the shortest swipe (level 0)'),
  dispMax: n(0, 1500, 'units', 'distance travelled by the longest swipe (level 7)'),
  arcForward: n(0, 500, 'units', 'extra forward travel of a sideways move'),
  height: n(0, 1000, 'height', 'tip height the thumb drives toward'),
  whiffVulnerable: flag('a miss leaves this thumb open to a pin'),
  attack: flag('move can hit'),
};
const moveSpecs: Record<string, Spec> = {};
for (const m of Object.keys(CONFIG.moves)) for (const [f, s] of Object.entries(MOVE_FIELDS)) moveSpecs[`moves.${m}.${f}`] = { ...s, text: `${m}: ${s.text}` };
moveSpecs['moves.pin.a'] = n(0, 60, 'frames', 'pin: not used');
moveSpecs['moves.pin.rHit'] = n(0, 120, 'frames', 'pin: not used');

const STYLE_FIELDS: Record<string, Spec> = {
  lateralStartup: n(-10, 20, 'frames', 'change to Step and Flank startup'),
  lateralDispPct: n(50, 150, '%', 'Step and Flank distance'),
  pinBeatExtra: n(-10, 30, 'frames', 'extra frames per beat when this player pins'),
  heavyExtra: n(0, 50, 'Grip', 'extra Grip damage on Press and Parry'),
  whiffRecoveryExtra: n(0, 60, 'frames', 'extra recovery on a missed Lunge or Flank'),
  reverseCenterPermille: n(0, 1000, '‰ of sweet zone', 'size of the reversal centre'),
  maxGrip: n(20, 200, 'Grip', 'starting and maximum Grip'),
};
const styleSpecs: Record<string, Spec> = {};
for (const st of Object.keys(STYLES)) for (const [f, s] of Object.entries(STYLE_FIELDS)) styleSpecs[`styles.${st}.${f}`] = { ...s, text: `${st}: ${s.text}` };

export const SPECS: Record<string, Spec> = {
  simVersion: { unit: '', text: 'rules version', locked: 'it identifies the shipped rules; replays depend on it' },
  fps: { unit: 'frames/s', text: 'simulation rate', locked: 'the 60 Hz tick is LOCKED in bible §4.1' },
  'world.baseY': n(0, 3000, 'units', 'forward distance from the center line to each base (total gap = 2×)'),
  'world.baseX': n(-2000, 2000, 'units', 'sideways offset of each base; positive puts the opponent to your right'),
  'world.reach': n(50, 3000, 'units', 'farthest the tip can be from its base'),
  'world.restReach': n(0, 3000, 'units', 'tip distance from base at bout start'),
  'world.halfWidth': n(50, 3000, 'units', 'sideways limit of the surface (±)'),
  'world.contactR': n(10, 1000, 'units', 'tips closer than this touch'),
  'world.tuckContactBonus': n(-900, 500, 'units', 'change to the contact distance against a tucked thumb'),
  'world.pinR': n(10, 1500, 'units', 'tips this close can pin'),
  'world.restHeight': n(0, 1000, 'height', 'neutral tip height'),
  'world.lowHeight': n(0, 1000, 'height', 'tip height while staggered, parried, slipped or pinned'),
  'world.heightRate': n(1, 1000, 'height/frame', 'fastest height change'),
  'world.pinSnapPerFrame': n(0, 500, 'units/frame', 'pull toward the target during pin startup'),
  ...moveSpecs,
  'cancel.windowFrames': n(0, 30, 'frames', 'startup frames in which a half move can be cancelled'),
  'cancel.maxChain': n(0, 10, 'count', 'cancels allowed in a row'),
  'cancel.extraCost': n(0, 100, 'Grip', 'extra Grip per cancel'),
  'cancel.lungeExtraStartup': n(0, 60, 'frames', 'extra wind-up on a Lunge that came from a cancel'),
  upgradeWindowFrames: n(0, 30, 'frames', 'startup frames in which a half swipe can grow into the full move'),
  'buffer.frames': n(0, 60, 'frames', 'how long an early swipe is remembered'),
  'buffer.fumbleCost': n(0, 100, 'Grip', 'cost of swiping while a swipe is already remembered'),
  'hit.nudgePush': n(0, 1500, 'units', 'push-back from a Jab'),
  'hit.nudgeGrip': n(0, 200, 'Grip', 'damage from a Jab'),
  'hit.pressGrip': n(0, 200, 'Grip', 'damage from a Lunge or Flank'),
  'hit.pressStagger': n(1, 180, 'frames', 'how long a Press leaves the target open'),
  'clash.dotNum': n(0, 10, 'ratio', 'head-on test, top of the fraction'),
  'clash.dotDen': n(1, 10, 'ratio', 'head-on test, bottom of the fraction'),
  'clash.evenWindow': n(0, 60, 'frames', 'starts this close together trade evenly; later than this is a Parry'),
  'clash.timingRef': { unit: 'word', text: 'which start the Parry rule compares', oneOf: ['moveStart', 'activeStart'] },
  'clash.evenGrip': n(0, 200, 'Grip', 'damage to both in an Even Clash'),
  'clash.evenPush': n(0, 1500, 'units', 'push-back for both in an Even Clash'),
  'clash.evenRecovery': n(1, 180, 'frames', 'recovery for both after an Even Clash'),
  'clash.evenHitstop': n(0, 60, 'frames', 'freeze on an Even Clash'),
  'clash.parryGrip': n(0, 200, 'Grip', 'damage to a parried attacker'),
  'clash.parryStun': n(1, 180, 'frames', 'how long a parried attacker is open'),
  'clash.parryHitstop': n(0, 60, 'frames', 'freeze on a Parry'),
  'pin.beats': n(1, 10, 'count', 'beats to win'),
  'pin.beatFrames': n(5, 240, 'frames', 'length of one beat'),
  'pin.suddenBeatFrames': n(5, 240, 'frames', 'length of one beat in Sudden Grip'),
  'pin.landHitstop': n(0, 60, 'frames', 'freeze when a pin lands'),
  'pin.arcPeriod': n(4, 360, 'frames', 'one sweep of the kick-out arc'),
  'pin.zoneBasePermille': n(0, 1000, '‰ of arc', 'sweet zone size at 0 Grip'),
  'pin.zoneGripPermille': n(0, 1000, '‰ of arc', 'extra sweet zone at 100 Grip'),
  'pin.reverseCenterPermille': n(0, 1000, '‰ of sweet zone', 'not read by the sim: each style carries its own value'),
  'pin.reverseMinGrip': n(0, 200, 'Grip', 'a reversal needs more Grip than this when the pin lands'),
  'pin.reverseStartBeats': n(0, 9, 'count', 'beats already counted in a reversed pin'),
  'pin.kickGripGain': n(0, 200, 'Grip', 'Grip gained by kicking out'),
  'pin.kickGripLoss': n(0, 200, 'Grip', 'Grip lost by the pinner on a kick-out'),
  'pin.kickPush': n(0, 1500, 'units', 'separation after a kick-out'),
  'pin.resetFrames': n(1, 180, 'frames', 'pause for both after a kick-out'),
  'grit.max': n(1, 10000, 'Grit', 'Grit needed for the second chance'),
  'grit.perGripLost': n(0, 100, 'Grit', 'Grit per Grip point lost to the opponent'),
  'grit.perPress': n(0, 1000, 'Grit', 'extra Grit when Pressed'),
  'grit.perPinned': n(0, 1000, 'Grit', 'extra Grit when pinned'),
  'grit.wideZonePermille': n(0, 1000, '‰ of arc', 'sweet zone of the Grit flick'),
  'grit.windowFrames': n(1, 360, 'frames', 'how long the Grit chance holds the count'),
  'clock.sweatyAt': n(1, 1800, 'frame', 'Sweaty Palms starts (900 = 0:15)'),
  'clock.suddenAt': n(1, 1800, 'frame', 'Sudden Grip starts (1500 = 0:25)'),
  'clock.bellAt': n(60, 1800, 'frame', 'bell (1800 = 0:30; a bout may never be longer)'),
  'clock.regenPerFrame': n(0, 6000, '1/600 Grip per frame', 'Opening Clash regen (10 = 1 Grip/s, so 150 = 15 Grip/s)'),
  'clock.regenDelay': n(0, 600, 'frames', 'frames without spending before regen starts'),
  'clock.lateRegenPerFrame': n(0, 6000, '1/600 Grip per frame', 'regen after Opening Clash (10 = 1 Grip/s)'),
  'clock.sweatyCostNum': n(0, 100, 'ratio', 'late cost multiplier, top of the fraction (3/2 = ×1.5)'),
  'clock.sweatyCostDen': n(1, 100, 'ratio', 'late cost multiplier, bottom of the fraction'),
  'clock.bellGripMargin': n(0, 200, 'Grip', 'Grip lead needed to win at the bell'),
  'grip.start': n(1, 200, 'Grip', 'Grip at bout start (capped by the style\'s maxGrip)'),
  'grip.max': n(1, 200, 'Grip', 'not read by the sim: use styles.*.maxGrip'),
  'grip.slipFrames': n(1, 360, 'frames', 'lockout after reaching 0 Grip'),
  'grip.slipVulnerableFrames': n(0, 360, 'frames', 'part of the lockout that is open to a pin'),
  'grip.slipRecoverGrip': n(1, 200, 'Grip', 'Grip after a slip'),
  'grip.stallRetreats': n(1, 100, 'count', 'Retreats without crossing center before the stall warning'),
  'grip.stallDrainPerFrame': n(0, 6000, '1/600 Grip per frame', 'drain while stalling (10 = 1 Grip/s)'),
  ...styleSpecs,
};

/** Numbers that exist in config.ts but that no rule reads (verified against the golden replays). */
export const INERT: readonly string[] = [
  ...Object.keys(CONFIG.moves).map((m) => `moves.${m}.attack`),
  ...Object.keys(CONFIG.moves).filter((m) => m !== 'flank').map((m) => `moves.${m}.arcForward`),
  'moves.tuck.whiffVulnerable', 'moves.retreat.whiffVulnerable', 'moves.step.whiffVulnerable',
  'moves.pin.a', 'moves.pin.rHit', 'moves.pin.dispMin', 'moves.pin.dispMax',
  'pin.reverseCenterPermille', 'grip.max',
];
/** Stored in the state (so checksums change) but never used: these moves cannot miss. */
export const NO_GAMEPLAY: readonly string[] = ['moves.tuck.rWhiff', 'moves.retreat.rWhiff', 'moves.step.rWhiff'];

/** The four bots have today's values of these written into their brains, so they play a changed number badly. */
export const BOT_BLIND: Record<string, string> = {
  'world.contactR': 'the bots aim for a 160-unit contact distance',
  'world.tuckContactBonus': 'the bots do not consider how much a Tuck shrinks contact',
  'world.baseX': 'the bots only attack a thumb that is almost straight ahead and side-step to line up first',
  'moves.jab.cost': 'the bots plan a Jab as if it cost 6 Grip',
  'moves.lunge.cost': 'the bots plan a Lunge as if it cost 18 Grip',
  'moves.flank.cost': 'the bots plan a Flank as if it cost 12 Grip',
  'moves.step.cost': 'the bots plan a Step as if it cost 5 Grip',
  'moves.retreat.cost': 'the bots plan a Retreat as if it cost 8 Grip',
  'moves.step.dispMin': 'the bots choose Step length from a 120–220 range',
  'moves.step.dispMax': 'the bots choose Step length from a 120–220 range',
  'moves.flank.dispMin': 'the bots throw Flanks only at Lunge range',
  'moves.flank.dispMax': 'the bots throw Flanks only at Lunge range',
  'cancel.extraCost': 'the bots plan a feint chain as if it cost 25 Grip',
  'clock.sweatyCostNum': 'the bots assume late costs are ×1.5',
  'clock.sweatyCostDen': 'the bots assume late costs are ×1.5',
  'clock.lateRegenPerFrame': 'the bots never rest to regenerate after Opening Clash',
  'clock.bellGripMargin': 'the bots assume a 3-Grip lead wins at the bell',
};
export const OPEN_DECISIONS: Record<string, string> = { 'clash.timingRef': 'D8', 'clock.lateRegenPerFrame': 'D9' };

export interface LeafRef { path: string; value: Leaf }
type Tree = Record<string, unknown>;

function walk(o: Tree, prefix: string, out: LeafRef[]): LeafRef[] {
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'object' && v !== null) walk(v as Tree, `${prefix}${k}.`, out);
    else out.push({ path: prefix + k, value: v as Leaf });
  }
  return out;
}

/** Every number as it is right now (inside withProposal: the proposal's numbers). */
export const currentLeaves = (): LeafRef[] => [...walk(CONFIG as unknown as Tree, '', []), ...walk(STYLES as unknown as Tree, 'styles.', [])];

/** Every shipped number, captured when the lab loads. */
export const LEAVES: readonly LeafRef[] = currentLeaves();

/** A path with no entry yet (a number somebody just added to the sim) still works, with a wide range. */
export const specOf = (l: LeafRef): Spec =>
  SPECS[l.path] ?? (typeof l.value === 'number' ? n(0, 100_000, '?', 'not described yet in tools/lab/src/numbers.ts') : typeof l.value === 'boolean' ? flag('not described yet') : { unit: 'word', text: 'not described yet', locked: 'not described in tools/lab/src/numbers.ts' });

export function setLeaf(path: string, value: Leaf): void {
  const keys = path.split('.');
  let o = (keys[0] === 'styles' ? STYLES : CONFIG) as unknown as Tree;
  if (keys[0] === 'styles') keys.shift();
  const last = keys.pop()!;
  for (const k of keys) o = o[k] as Tree;
  o[last] = value;
}
