import { describe, expect, it } from 'vitest';
import { integratedLoudness, samplePeakDb } from '../src/loudness.ts';
import { mixTimeline, representativeBout } from '../src/offline-mix.ts';

describe('placeholder mix of a representative bout (audio-design loudness target)', () => {
  const SR = 24000; // half rate keeps the test fast; loudness is rate-independent within ~0.1 LU
  const mix = mixTimeline(representativeBout(), { sampleRate: SR });

  it('lands at -18 ±2 LUFS integrated (handheld/mobile target)', () => {
    const lufs = integratedLoudness([mix], SR);
    expect(lufs).toBeGreaterThanOrEqual(-20);
    expect(lufs).toBeLessThanOrEqual(-16);
  });
  it('leaves headroom before the limiter: sample peak ≤ -0.5 dBFS', () => {
    expect(samplePeakDb([mix])).toBeLessThanOrEqual(-0.5);
  });
  it('mute is silence', () => {
    const muted = mixTimeline(representativeBout().slice(0, 20), { sampleRate: SR, seconds: 3, settings: { muted: true } });
    expect(samplePeakDb([muted])).toBe(-Infinity);
  });
  it('the 30 s clock audibly builds: Sudden Grip is louder than Opening Clash', () => {
    const bed = mixTimeline([], { sampleRate: SR });
    const early = integratedLoudness([bed.subarray(SR * 2, SR * 12)], SR);
    const late = integratedLoudness([bed.subarray(SR * 26, SR * 30)], SR);
    expect(late - early).toBeGreaterThan(4);
  });
});
