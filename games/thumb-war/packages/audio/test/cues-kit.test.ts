import { describe, expect, it } from 'vitest';
import { EVENT_TYPES, type SimEventLike } from '../src/events.ts';
import { EVENT_CUES, HITSTOP_FRAMES, resolveCues } from '../src/cues.ts';
import { SOUND_IDS, renderSound, renderCrowdBed } from '../src/kit.ts';
import { integratedLoudness, samplePeakDb } from '../src/loudness.ts';

const ev = (f: number, type: SimEventLike['type'], p = 0, v = 0): SimEventLike => ({ f, type, p, v });

describe('event map (bible §4.10)', () => {
  it('maps every sim event type to at least one cue', () => {
    for (const t of EVENT_TYPES) expect(EVENT_CUES[t].length, t).toBeGreaterThan(0);
  });
  it('only references sounds the kit can render', () => {
    for (const t of EVENT_TYPES) for (const c of EVENT_CUES[t]) expect(SOUND_IDS).toContain(c.sound);
  });
  it('is deterministic for the same seed and event', () => {
    expect(resolveCues(ev(120, 'hitPress', 1), { seed: 7 })).toEqual(resolveCues(ev(120, 'hitPress', 1), { seed: 7 }));
  });
  it('varies pitch and volume between hits, within the cue’s jitter range', () => {
    const rates = new Set<number>();
    for (let f = 0; f < 50; f++) {
      const [v] = resolveCues(ev(f, 'hitNudge', 0), { seed: 1 });
      const spec = EVENT_CUES.hitNudge[0]!;
      const maxRate = Math.pow(2, spec.pitchJitter / 12);
      expect(v!.rate).toBeGreaterThanOrEqual(1 / maxRate - 1e-9);
      expect(v!.rate).toBeLessThanOrEqual(maxRate + 1e-9);
      expect(Math.abs(v!.gainDb - spec.gainDb)).toBeLessThanOrEqual(spec.volJitterDb + 1e-9);
      rates.add(v!.rate);
    }
    expect(rates.size).toBeGreaterThan(40);
  });
  it('delays follow-through cues until hit-stop ends (feel spec §7)', () => {
    const voices = resolveCues(ev(100, 'parry', 0), { seed: 1 });
    const impact = voices.find((v) => v.delayFrames === 0);
    const after = voices.find((v) => v.delayFrames > 0);
    expect(impact).toBeDefined();
    expect(after!.delayFrames).toBe(HITSTOP_FRAMES.parry);
  });
  it('uses a hit-stop override from the sim when given', () => {
    const voices = resolveCues(ev(100, 'parry', 0), { seed: 1, hitstopFrames: 9 });
    expect(Math.max(...voices.map((v) => v.delayFrames))).toBe(9);
  });
  it('plays a both-player event (clashEven) once, not twice', () => {
    expect(resolveCues(ev(50, 'clashEven', 0), { seed: 1 }).length).toBeGreaterThan(0);
    expect(resolveCues(ev(50, 'clashEven', 1), { seed: 1 })).toEqual([]);
  });
  it('reduced audio drops cosmetic low-priority cues but keeps gameplay-critical ones', () => {
    const full = resolveCues(ev(10, 'moveStart', 0, 1), { seed: 1 });
    const reduced = resolveCues(ev(10, 'moveStart', 0, 1), { seed: 1, reduced: true });
    expect(full.length).toBeGreaterThan(reduced.length);
    expect(resolveCues(ev(10, 'pinLanded', 0), { seed: 1, reduced: true }).length).toBeGreaterThan(0);
    expect(resolveCues(ev(10, 'beat', 1, 1), { seed: 1, reduced: true }).length).toBeGreaterThan(0);
  });
  it('announcer beats carry a caption for accessibility (§15.3)', () => {
    const vs = resolveCues(ev(10, 'beat', 1, 2), { seed: 1 });
    expect(vs.some((v) => v.bus === 'announcer' && v.caption === 'TWO…')).toBe(true);
  });
  it('pans by player, global events centred', () => {
    const p0 = resolveCues(ev(10, 'hitNudge', 0), { seed: 1 })[0]!;
    const p1 = resolveCues(ev(10, 'hitNudge', 1), { seed: 1 })[0]!;
    const g = resolveCues(ev(10, 'bell', -1), { seed: 1 })[0]!;
    expect(p0.pan).toBeLessThan(0);
    expect(p1.pan).toBeGreaterThan(0);
    expect(g.pan).toBe(0);
  });
});

describe('procedural placeholder kit', () => {
  const SR = 48000;
  it.each(SOUND_IDS)('%s renders finite, audible, with headroom', (id) => {
    const s = renderSound(id, SR);
    expect(s.length).toBeGreaterThan(SR * 0.02);
    expect(s.length).toBeLessThan(SR * 4);
    let peak = 0;
    for (const x of s) {
      expect(Number.isFinite(x)).toBe(true);
      peak = Math.max(peak, Math.abs(x));
    }
    expect(peak).toBeGreaterThan(0.05);
    expect(peak).toBeLessThanOrEqual(0.9);
  });
  it('is deterministic', () => {
    expect(renderSound('slap', SR)).toEqual(renderSound('slap', SR));
  });
  it('crowd bed loops without a click (ends near where it starts)', () => {
    const bed = renderCrowdBed(SR, 4);
    expect(bed.length).toBe(SR * 4);
    expect(Math.abs(bed[0]! - bed[bed.length - 1]!)).toBeLessThan(0.05);
  });
});

describe('loudness meter (ITU-R BS.1770)', () => {
  const SR = 48000;
  const sine = (amp: number, hz: number, secs: number) => {
    const out = new Float32Array(SR * secs);
    for (let i = 0; i < out.length; i++) out[i] = amp * Math.sin((2 * Math.PI * hz * i) / SR);
    return out;
  };
  it('a 1 kHz sine at -20 dBFS on one channel reads ≈ -23 LUFS', () => {
    expect(integratedLoudness([sine(0.1, 1000, 5)], SR)).toBeCloseTo(-23, 0);
  });
  it('silence is gated out (-Infinity)', () => {
    expect(integratedLoudness([new Float32Array(SR * 2)], SR)).toBe(-Infinity);
  });
  it('sample peak in dBFS', () => {
    expect(samplePeakDb([sine(0.5, 1000, 1)])).toBeCloseTo(-6.02, 1);
  });
});
