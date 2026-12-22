// Event → cue map (bible §4.10 events, §7 feel spec). Every number is [TUNE]; the sound choices are placeholders
// mapped to the procedural kit. TODO(CD / sound designer): final sound identity, which events speak through the
// announcer, crowd reactions, and whether moveStart should make any sound at all.

import type { EventType, SimEventLike } from './events.ts';
import { hashEvent, jitter, mulberry32 } from './rng.ts';
import type { SoundId } from './kit.ts';

export type BusId = 'sfx' | 'announcer' | 'crowd' | 'music';

export interface CueSpec {
  sound: SoundId;
  bus: BusId;
  /** 0…100. Higher survives voice stealing. < REDUCED_MIN_PRIORITY is cosmetic (dropped in reduced audio). */
  priority: number;
  gainDb: number;
  /** ± semitones */
  pitchJitter: number;
  /** ± dB */
  volJitterDb: number;
  /** 'impact' plays on the event frame; 'afterHitstop' waits for the sim's hit-stop freeze to end. */
  timing?: 'impact' | 'afterHitstop';
  /** For events the sim emits once per player on the same frame (clashEven): play only for this player. */
  onlyPlayer?: number;
  /** Announcer caption (§15.3 captions for callouts). */
  caption?: (e: SimEventLike) => string | undefined;
  /** Crowd intensity boost (0…1) that decays over `boostFrames`. */
  crowdBoost?: number;
  boostFrames?: number;
}

/** Sim hit-stop per event (feel spec §7) used when the caller does not pass the sim's own value. [TUNE] */
export const HITSTOP_FRAMES: Partial<Record<EventType, number>> = {
  hitPress: 5, clashEven: 4, parry: 6, pinLanded: 8, kickOut: 6, reversal: 10, boutEnd: 30,
};

export const REDUCED_MIN_PRIORITY = 30;

const COUNT = ['ONE…', 'TWO…', 'THREE!'];
const PHASE_CALLOUTS = ['', 'SWEATY PALMS!', 'SUDDEN GRIP!'];

const sfx = (sound: SoundId, priority: number, gainDb: number, pitchJitter = 1, volJitterDb = 1.5, extra: Partial<CueSpec> = {}): CueSpec =>
  ({ sound, bus: 'sfx', priority, gainDb, pitchJitter, volJitterDb, ...extra });

export const EVENT_CUES: Record<EventType, CueSpec[]> = {
  moveStart: [sfx('swish', 25, -14, 2, 2), sfx('squeak', 15, -20, 2, 3)],
  cancel: [sfx('swish', 20, -16, 2, 2)],
  fumble: [sfx('fumble', 45, -10, 1, 1)],
  hitNudge: [sfx('thud', 50, -8, 1.5, 1.5)],
  hitPress: [sfx('thump', 70, -5, 1, 1.5), sfx('grunt', 40, -12, 1.5, 2)],
  clashEven: [sfx('crack', 70, -6, 1, 1.5, { onlyPlayer: 0, crowdBoost: 0.1, boostFrames: 60 })],
  parry: [
    sfx('slap', 80, -4, 0.7, 1),
    { sound: 'ooh', bus: 'crowd', priority: 55, gainDb: -8, pitchJitter: 0.5, volJitterDb: 1, timing: 'afterHitstop', crowdBoost: 0.2, boostFrames: 120 },
    sfx('glint', 35, -14, 0.5, 1, { timing: 'afterHitstop' }),
  ],
  whiff: [sfx('whoosh', 35, -12, 1.5, 2)],
  slip: [sfx('slip', 60, -8, 0.7, 1)],
  stallWarning: [sfx('warn', 60, -10, 0, 0)],
  pinRingOn: [sfx('ringOn', 55, -12, 0, 0.5)],
  pinRingOff: [sfx('ringOff', 30, -16, 0, 0.5)],
  pinLanded: [
    sfx('ringSlam', 90, -3, 0.5, 1, { crowdBoost: 0.3, boostFrames: 180 }),
    { sound: 'crowdRise', bus: 'crowd', priority: 60, gainDb: -8, pitchJitter: 0.3, volJitterDb: 1, timing: 'afterHitstop' },
  ],
  beat: [
    sfx('tick', 50, -10, 0, 0.5),
    {
      sound: 'count', bus: 'announcer', priority: 85, gainDb: -4, pitchJitter: 0, volJitterDb: 0,
      caption: (e) => COUNT[Math.min(COUNT.length, Math.max(1, e.v)) - 1],
    },
  ],
  kickOut: [
    sfx('pop', 85, -4, 0.7, 1),
    sfx('ropeTwang', 70, -8, 0.5, 1),
    { sound: 'roar', bus: 'crowd', priority: 65, gainDb: -6, pitchJitter: 0.3, volJitterDb: 1, timing: 'afterHitstop', crowdBoost: 0.35, boostFrames: 180 },
  ],
  kickOutMiss: [sfx('thudSoft', 50, -10, 1, 1)],
  reversal: [
    sfx('slap', 90, -3, 0.5, 1),
    sfx('ropeTwang', 70, -8, 0.5, 1),
    { sound: 'callout', bus: 'announcer', priority: 90, gainDb: -4, pitchJitter: 0, volJitterDb: 0, timing: 'afterHitstop', caption: () => 'REVERSAL!' },
    { sound: 'roar', bus: 'crowd', priority: 65, gainDb: -5, pitchJitter: 0.3, volJitterDb: 1, timing: 'afterHitstop', crowdBoost: 0.4, boostFrames: 240 },
  ],
  gritReady: [sfx('glint', 50, -10, 0, 0.5)],
  gritUsed: [sfx('gritSwell', 80, -6, 0, 0.5, { crowdBoost: 0.25, boostFrames: 120 })],
  phaseChange: [
    { sound: 'sting', bus: 'music', priority: 75, gainDb: -6, pitchJitter: 0, volJitterDb: 0 },
    { sound: 'callout', bus: 'announcer', priority: 80, gainDb: -4, pitchJitter: 0, volJitterDb: 0, caption: (e) => PHASE_CALLOUTS[e.v] || undefined },
  ],
  bell: [{ sound: 'bell', bus: 'sfx', priority: 100, gainDb: -3, pitchJitter: 0, volJitterDb: 0 }],
  boutEnd: [
    { sound: 'roar', bus: 'crowd', priority: 90, gainDb: -4, pitchJitter: 0, volJitterDb: 0, timing: 'afterHitstop', crowdBoost: 0.5, boostFrames: 300 },
    { sound: 'chant', bus: 'music', priority: 80, gainDb: -6, pitchJitter: 0, volJitterDb: 0, timing: 'afterHitstop' },
    { sound: 'callout', bus: 'announcer', priority: 95, gainDb: -4, pitchJitter: 0, volJitterDb: 0, caption: (e) => (e.p < 0 ? 'DRAW!' : 'WINNER!') },
  ],
};

export interface PlannedVoice {
  sound: SoundId;
  bus: BusId;
  priority: number;
  gainDb: number;
  /** playback rate (pitch) */
  rate: number;
  /** -1…+1 */
  pan: number;
  /** frames after the event frame before the voice starts */
  delayFrames: number;
  caption?: string;
  crowdBoost?: number;
  boostFrames?: number;
}

export interface ResolveOptions {
  seed: number;
  /** cosmetic cues off (§15.3) */
  reduced?: boolean;
  /** the sim's hit-stop for this event, if the caller has it (overrides HITSTOP_FRAMES) */
  hitstopFrames?: number;
  /** stereo position per player. Which side is which depends on the camera (D7): the client sets it. */
  playerPan?: readonly [number, number];
  cues?: Record<EventType, CueSpec[]>;
}

/** Turn one sim event into the voices to play. Pure and deterministic (seed + event identity). */
export function resolveCues(e: SimEventLike, opts: ResolveOptions): PlannedVoice[] {
  const table = opts.cues ?? EVENT_CUES;
  const pan = e.p < 0 ? 0 : (opts.playerPan ?? [-0.3, 0.3])[e.p] ?? 0;
  const out: PlannedVoice[] = [];
  table[e.type].forEach((c, i) => {
    if (c.onlyPlayer !== undefined && e.p !== c.onlyPlayer) return;
    if (opts.reduced && c.priority < REDUCED_MIN_PRIORITY) return;
    const rng = mulberry32(hashEvent(opts.seed, e.f, e.type, e.p, i));
    const v: PlannedVoice = {
      sound: c.sound,
      bus: c.bus,
      priority: c.priority,
      gainDb: c.gainDb + jitter(rng, c.volJitterDb),
      rate: Math.pow(2, jitter(rng, c.pitchJitter) / 12),
      pan: c.bus === 'sfx' ? pan : 0,
      delayFrames: c.timing === 'afterHitstop' ? (opts.hitstopFrames ?? HITSTOP_FRAMES[e.type] ?? 0) : 0,
    };
    const caption = c.caption?.(e);
    if (c.caption) {
      if (!caption) return; // announcer cue with nothing to say (e.g. phaseChange back to opening)
      v.caption = caption;
    }
    if (c.crowdBoost) { v.crowdBoost = c.crowdBoost; v.boostFrames = c.boostFrames ?? 120; }
    out.push(v);
  });
  return out;
}
