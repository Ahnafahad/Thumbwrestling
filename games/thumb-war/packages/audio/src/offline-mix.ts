// Offline mixdown of an event timeline with the same cue map, kit, bus levels, ducking and crowd model as the live
// engine (mono, no limiter, linear-interpolated resampling for pitch). Used to measure loudness and peaks of a
// representative bout. Approximation: ducking and crowd gains switch per 10 ms block instead of per sample.

import { CrowdModel, crowdParams } from './crowd.ts';
import { resolveCues, type BusId } from './cues.ts';
import { dbToGain } from './db.ts';
import { Biquad } from './dsp.ts';
import { DEFAULT_DUCK, DEFAULT_SETTINGS, LOUDNESS_TRIM_DB, type AudioSettings } from './engine.ts';
import { CLOCK, FPS, type SimEventLike } from './events.ts';
import { renderCrowdBed, renderSound, type SoundId } from './kit.ts';
import { eventKey } from './ledger.ts';

export interface MixOptions {
  sampleRate?: number;
  seconds?: number;
  settings?: Partial<AudioSettings>;
  trimDb?: number;
  crowdBed?: boolean;
  seed?: number;
}

export function mixTimeline(events: readonly SimEventLike[], o: MixOptions = {}): Float32Array {
  const sr = o.sampleRate ?? 48000;
  const secs = o.seconds ?? (CLOCK.bellAt / FPS + 4);
  const s = { ...DEFAULT_SETTINGS, ...o.settings };
  const n = Math.round(sr * secs);
  const busDb: Record<BusId, number> = { sfx: s.sfxDb, announcer: s.announcerDb, crowd: s.crowdDb, music: s.musicDb };
  const tracks: Record<BusId, Float32Array> = {
    sfx: new Float32Array(n), announcer: new Float32Array(n), crowd: new Float32Array(n), music: new Float32Array(n),
  };
  const cache = new Map<SoundId, Float32Array>();
  const get = (id: SoundId) => { let b = cache.get(id); if (!b) cache.set(id, b = renderSound(id, sr)); return b; };
  const crowd = new CrowdModel();
  const announcer: Array<[number, number]> = [];

  for (const e of events) {
    for (const v of resolveCues(e, { seed: o.seed ?? 1, reduced: s.reducedAudio })) {
      if (v.crowdBoost) crowd.addBoost(eventKey(e), e.f, v.crowdBoost, v.boostFrames ?? 120);
      const buf = get(v.sound), g = dbToGain(v.gainDb), start = Math.round(((e.f + v.delayFrames) / FPS) * sr);
      const len = Math.floor(buf.length / v.rate), out = tracks[v.bus];
      for (let i = 0; i < len && start + i < n; i++) {
        const x = i * v.rate, k = Math.floor(x), fr = x - k;
        out[start + i]! += g * ((buf[k] ?? 0) * (1 - fr) + (buf[k + 1] ?? 0) * fr);
      }
      if (v.bus === 'announcer') announcer.push([start, start + len]);
    }
  }

  if (o.crowdBed !== false) {
    const bed = renderCrowdBed(sr, 4), lp = new Biquad('lowpass', sr, 1000), block = Math.round(sr / 100);
    for (let b0 = 0; b0 < n; b0 += block) {
      const p = crowdParams(crowd.intensity(Math.floor((b0 / sr) * FPS)));
      lp.set(p.cutoffHz);
      const g = dbToGain(p.gainDb);
      for (let i = b0; i < Math.min(n, b0 + block); i++) tracks.crowd[i]! += g * lp.run(bed[i % bed.length]!);
    }
  }

  const out = new Float32Array(n);
  const master = dbToGain(s.masterDb + (o.trimDb ?? LOUDNESS_TRIM_DB));
  const block = Math.round(sr / 100);
  for (let b0 = 0; b0 < n; b0 += block) {
    const ducked = announcer.some(([a, z]) => b0 + block > a && b0 < z);
    const dm = ducked ? dbToGain(DEFAULT_DUCK.music) : 1, dc = ducked ? dbToGain(DEFAULT_DUCK.crowd) : 1;
    for (let i = b0; i < Math.min(n, b0 + block); i++) {
      out[i] = master * (
        dbToGain(busDb.sfx) * tracks.sfx[i]! + dbToGain(busDb.announcer) * tracks.announcer[i]! +
        dbToGain(busDb.crowd) * dc * tracks.crowd[i]! + dbToGain(busDb.music) * dm * tracks.music[i]!);
    }
  }
  return s.muted ? out.fill(0) : out;
}

/**
 * A scripted, representative 30 s bout (one of each big moment, steady small traffic). Not a sim replay: the
 * audio package does not depend on the sim. Re-measure with real replays once the client wires both together.
 */
export function representativeBout(): SimEventLike[] {
  const ev: SimEventLike[] = [];
  const add = (f: number, type: SimEventLike['type'], p = 0, v = 0) => ev.push({ f, type, p, v });
  for (let f = 40; f < CLOCK.bellAt; f += 23) {
    const p = (f / 23) % 2 | 0;
    add(f, 'moveStart', p, 1);
    if (f % 3 === 0) add(f + 8, 'hitNudge', 1 - p);
    else if (f % 3 === 1) add(f + 8, 'whiff', p);
  }
  add(300, 'hitPress', 0); add(420, 'clashEven', 0); add(420, 'clashEven', 1); add(600, 'parry', 1);
  add(700, 'pinRingOn', 1); add(720, 'pinLanded', 1);
  add(750, 'beat', 0, 1); add(780, 'beat', 0, 2); add(790, 'kickOut', 0);
  add(900, 'phaseChange', -1, 1); add(1000, 'fumble', 0); add(1100, 'slip', 1); add(1150, 'gritReady', 0);
  add(1250, 'stallWarning', 1); add(1350, 'reversal', 0); add(1500, 'phaseChange', -1, 2);
  add(1600, 'pinLanded', 0); add(1615, 'beat', 1, 1); add(1630, 'beat', 1, 2); add(1640, 'gritUsed', 1);
  add(1700, 'kickOutMiss', 1); add(1800, 'bell', -1); add(1800, 'boutEnd', 0, 1);
  return ev.sort((a, b) => a.f - b.f);
}
