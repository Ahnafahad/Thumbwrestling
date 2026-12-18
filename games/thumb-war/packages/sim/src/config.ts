// Every tunable number of the fight simulation lives here (bible §4, §11.3).
// Units: frames at 60 Hz, world units (top-down, §4.2), Grip in fixed-point (GRIP_SCALE per Grip point).
// Tags in comments: [TUNE] = starting number; [VERIFY:Xn] = must be confirmed by local research job Xn.
// Integers only. The sim never uses floats, so these must stay integers too (checked by a unit test).

export const SIM_VERSION = 1;

/** Fixed-point scale for Grip: 1 Grip point = 600 units, so 15/s regen = 150/frame and x1.5 costs stay exact. */
export const GRIP_SCALE = 600;
export const g = (points: number): number => points * GRIP_SCALE;

export type MoveId = 'jab' | 'lunge' | 'tuck' | 'retreat' | 'step' | 'flank' | 'counter' | 'pin';

export interface MoveData {
  /** startup (anticipation) frames */
  s: number;
  /** active frames */
  a: number;
  /** recovery frames on whiff */
  rWhiff: number;
  /** recovery frames after a hit (or after a clean, non-attacking move) */
  rHit: number;
  /** Grip cost in Grip points (scaled by GRIP_SCALE at use) */
  cost: number;
  /** displacement along the move's own axis at swipe level 0 and level 7 */
  dispMin: number;
  dispMax: number;
  /** extra forward (reach-axis) displacement for sideways moves (Flank arc) */
  arcForward: number;
  /** tip height the thumb drives toward during the move (0 flat … 1000 raised) */
  height: number;
  /** recovery after a whiff leaves the thumb vulnerable (pin ring can light) */
  whiffVulnerable: boolean;
  /** move can hit the opponent on contact during its active frames */
  attack: boolean;
}

export const CONFIG = {
  simVersion: SIM_VERSION,
  fps: 60,

  // ── Space model §4.2 ──────────────────────────────────────────────────────────────
  // The bible's sketch put the bases at y = ±1000 with REACH 850: the tips could never meet (gap 300 > CONTACT_R).
  // Corrected (Decision Log 2026-12-18, P1): bases at y = ±BASE_Y, so both tips can cross the center line.
  world: {
    baseY: 600, //            [TUNE] [VERIFY:G1] distance from center line to each base (knuckle pivot)
    baseX: 0, //              [TUNE] [VERIFY:G1] lateral offset of the bases (0 = bases face each other squarely)
    reach: 850, //            [TUNE] [VERIFY:B1,G1] max |tip − base|
    restReach: 350, //        [TUNE] tip distance from base at bout start (tips 500 apart)
    halfWidth: 1000, //       lateral clamp of the surface [VERIFY:G1]
    contactR: 160, //         [TUNE] tips closer than this are in contact
    tuckContactBonus: -40, // [TUNE] contact radius change against a tucked thumb during Tuck active
    pinR: 210, //             [TUNE] pin ring radius
    restHeight: 500, //       neutral tip height
    lowHeight: 300, //        height while staggered / parried / slipped / pinned
    heightRate: 60, //        max height change per frame
    pinSnapPerFrame: 40, //   pin startup pulls the pinner's tip toward the target by this much per frame
  },

  // ── Moves and frame data §4.3 ─────────────────────────────────────────────────────
  // Grip costs: tuning pass 1 (2026-12-18, balance report). Bible values were jab 6, lunge 18, tuck 4, retreat 8,
  // step 5, flank 12, counter 10, pin 15. With those, nobody can afford a pin after 0:15 and half of all bouts
  // idle to the bell. Pin 15 → 5 (a whiffed pin is already punished by 24 f vulnerable), others ≈ ×0.7.
  moves: {
    jab: { s: 4, a: 4, rWhiff: 8, rHit: 6, cost: 4, dispMin: 120, dispMax: 220, arcForward: 0, height: 600, whiffVulnerable: false, attack: true },
    lunge: { s: 12, a: 6, rWhiff: 22, rHit: 14, cost: 13, dispMin: 300, dispMax: 480, arcForward: 0, height: 700, whiffVulnerable: true, attack: true },
    tuck: { s: 2, a: 6, rWhiff: 6, rHit: 6, cost: 4, dispMin: 100, dispMax: 180, arcForward: 0, height: 250, whiffVulnerable: false, attack: false },
    retreat: { s: 4, a: 8, rWhiff: 12, rHit: 12, cost: 6, dispMin: 250, dispMax: 400, arcForward: 0, height: 500, whiffVulnerable: false, attack: false },
    step: { s: 3, a: 5, rWhiff: 7, rHit: 7, cost: 4, dispMin: 120, dispMax: 220, arcForward: 0, height: 500, whiffVulnerable: false, attack: false },
    flank: { s: 8, a: 8, rWhiff: 16, rHit: 16, cost: 9, dispMin: 300, dispMax: 450, arcForward: 80, height: 700, whiffVulnerable: true, attack: true },
    counter: { s: 2, a: 6, rWhiff: 20, rHit: 10, cost: 7, dispMin: 150, dispMax: 150, arcForward: 0, height: 650, whiffVulnerable: true, attack: false },
    pin: { s: 6, a: 0, rWhiff: 24, rHit: 0, cost: 5, dispMin: 0, dispMax: 0, arcForward: 0, height: 750, whiffVulnerable: true, attack: false },
  } satisfies Record<MoveId, MoveData>,

  cancel: {
    windowFrames: 3, //   a new swipe during startup frames 1..3 of a Jab, Step or Tuck cancels into it
    maxChain: 2,
    extraCost: 4, //      Grip points per cancel
    lungeExtraStartup: 3, // a cancelled-into Lunge is telegraphed
  },
  upgradeWindowFrames: 3, // a half move upgrades to its full move during startup frames 1..3 (§5.2)
  buffer: { frames: 9, fumbleCost: 3 },

  hit: {
    nudgePush: 150,
    nudgeGrip: 6,
    pressGrip: 15,
    pressStagger: 24,
  },

  // ── Clash and parry §4.5 ──────────────────────────────────────────────────────────
  clash: {
    /** approach vectors must satisfy dot(a,b) < −(num/den)·|a||b| */
    dotNum: 1,
    dotDen: 2,
    evenWindow: 3, //       both started within this many frames → Even Clash; ≥ evenWindow+1 later → Parry
    /**
     * Which start the "later side wins" rule compares. 'activeStart' is the literal bible text; with it a Counter
     * thrown on reaction (≥ 11 f) reaches active only 1–4 f after a Lunge's active, so parries almost never
     * happen. 'moveStart' compares when each side committed, which is what §4.5's intent ("Lunges can be reacted
     * to with a Counter") needs. PROPOSED in the Decision Log; the balance report measures both.
     */
    timingRef: 'moveStart' as 'moveStart' | 'activeStart',
    evenGrip: 12,
    evenPush: 200,
    evenRecovery: 18,
    evenHitstop: 4,
    parryGrip: 25,
    parryStun: 30,
    parryHitstop: 6,
  },

  // ── Pin / kick-out / reversal / Grit §4.6 ─────────────────────────────────────────
  pin: {
    beats: 3,
    beatFrames: 30,
    suddenBeatFrames: 15,
    landHitstop: 8,
    arcPeriod: 36, //          kick-out timing arc period (frames)
    zoneBasePermille: 80, //   sweet zone = 8% + 22% × Grip/100 of the arc
    zoneGripPermille: 220,
    reverseCenterPermille: 300, // reversal (a): flick in the center 30% of the sweet zone …
    reverseMinGrip: 50, //         … and the pin landed while the defender had > 50 Grip
    reverseStartBeats: 1, //       a reversed pin starts with this many beats already counted ("at beat 2")
    kickGripGain: 10,
    kickGripLoss: 10,
    kickPush: 200,
    resetFrames: 20,
  },
  grit: {
    max: 60, //               [TUNE] Grit meter size in "damage points"
    perGripLost: 1, //        each Grip point lost to an opponent's action fills 1
    perPress: 6, //           being Pressed fills an extra 6
    perPinned: 20, //         being pinned fills an extra 20
    wideZonePermille: 500, // the Grit flick's sweet zone
    windowFrames: 36, //      the Grit second chance holds the count for one arc period
  },

  // ── Clock §4.7 ────────────────────────────────────────────────────────────────────
  clock: {
    sweatyAt: 900, //  0:15
    suddenAt: 1500, // 0:25
    bellAt: 1800, //   0:30
    regenPerFrame: 150, //   +15 Grip/s in fixed point (Opening Clash only)
    regenDelay: 30, //       frames without spending before regen starts
    /**
     * Regen after 0:15. The bible says it stops (0). Balance runs show the endgame then starves (nobody can afford
     * moves or pins); a trickle is the CD's call (rule change). Measured in the balance report.
     */
    lateRegenPerFrame: 0,
    sweatyCostNum: 3, //     costs ×1.5 from Sweaty Palms on
    sweatyCostDen: 2,
    bellGripMargin: 3, //    bell: higher Grip by ≥ 3 wins
  },

  // ── Grip, anti-mash, anti-stall §4.8 ──────────────────────────────────────────────
  grip: {
    start: 100,
    max: 100,
    slipFrames: 60,
    slipVulnerableFrames: 30,
    slipRecoverGrip: 35,
    stallRetreats: 3,
    stallDrainPerFrame: 50, // −5 Grip/s in fixed point
  },
} as const;

export type Config = typeof CONFIG;

// ── Thumb Styles §11.3 (sidegrades, balance-gated) ───────────────────────────────────
export type StyleId = 'classic' | 'quickSlip' | 'heavyKnuckle' | 'trapArtist';
export const STYLE_IDS: readonly StyleId[] = ['classic', 'quickSlip', 'heavyKnuckle', 'trapArtist'];

export interface StyleMods {
  /** startup change for Step and Flank */
  lateralStartup: number;
  /** displacement multiplier for Step and Flank, percent */
  lateralDispPct: number;
  /** extra frames per beat when THIS player is the pinner */
  pinBeatExtra: number;
  /** extra Grip loss inflicted by this player's Press and Parry */
  heavyExtra: number;
  /** extra whiff recovery on Lunge and Flank */
  whiffRecoveryExtra: number;
  /** reversal center zone, permille of the sweet zone */
  reverseCenterPermille: number;
  /** max (and starting) Grip */
  maxGrip: number;
}

export const STYLES: Record<StyleId, StyleMods> = {
  classic: { lateralStartup: 0, lateralDispPct: 100, pinBeatExtra: 0, heavyExtra: 0, whiffRecoveryExtra: 0, reverseCenterPermille: 300, maxGrip: 100 },
  quickSlip: { lateralStartup: -1, lateralDispPct: 110, pinBeatExtra: 3, heavyExtra: 0, whiffRecoveryExtra: 0, reverseCenterPermille: 300, maxGrip: 100 },
  heavyKnuckle: { lateralStartup: 0, lateralDispPct: 100, pinBeatExtra: 0, heavyExtra: 6, whiffRecoveryExtra: 4, reverseCenterPermille: 300, maxGrip: 100 },
  trapArtist: { lateralStartup: 0, lateralDispPct: 100, pinBeatExtra: 0, heavyExtra: 0, whiffRecoveryExtra: 0, reverseCenterPermille: 400, maxGrip: 85 },
};

/** Things the local research must confirm before these numbers are trusted (also listed in PROJECT_STATUS.md). */
export const RESEARCH_TODO = [
  'G1: base arrangement (are the knuckle pivots opposite each other, or offset laterally?) → world.baseX/baseY',
  'G1: base-to-base distance and usable surface size relative to thumb length → world.baseY, world.halfWidth',
  'B1/G1: thumb reach (max tip distance from pivot) and rest position → world.reach, world.restReach',
  'A1/B1: real attack and dodge timings (startup / active / recovery) → moves.*',
  'C1: real pin hold length and kick-out escape timing → pin.beatFrames, pin.arcPeriod, sweet zone',
] as const;
