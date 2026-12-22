// PLACEHOLDER SOUND KIT — every sound here is synthesized in code (no samples, nothing licensed).
// It exists so the engine, mix and event map can be built and tested now. The final audio pack (recorded foley,
// original announcer voice, crowd, chant — bible §7, §12.3) comes from the local machine and replaces these
// buffers by SoundId. TODO(CD / sound designer): the sound identity itself; none of these are creative decisions.
//
// All renders are deterministic (seeded noise) and peak-normalized to KIT_PEAK; per-cue levels live in cues.ts.

import { Biquad, Osc, env, noiseSource, normalize, saw, square, swell } from './dsp.ts';

export const SOUND_IDS = [
  'swish', 'squeak', 'fumble', 'thud', 'thump', 'grunt', 'crack', 'slap', 'ooh', 'glint', 'whoosh', 'slip', 'warn',
  'ringOn', 'ringOff', 'ringSlam', 'crowdRise', 'count', 'tick', 'pop', 'ropeTwang', 'roar', 'thudSoft', 'callout',
  'gritSwell', 'sting', 'bell', 'chant',
] as const;

export type SoundId = (typeof SOUND_IDS)[number];

export const KIT_PEAK = 0.8;

type Gen = (t: number, i: number) => number;

function render(sr: number, secs: number, gen: (ctx: { sr: number; n: number }) => Gen): Float32Array {
  const n = Math.round(sr * secs);
  const out = new Float32Array(n);
  const g = gen({ sr, n });
  for (let i = 0; i < n; i++) out[i] = g(i / sr, i);
  // 5 ms fade-out so nothing ends on a click.
  const fade = Math.min(n, Math.round(sr * 0.005));
  for (let i = 0; i < fade; i++) out[n - 1 - i]! *= i / fade;
  return normalize(out, KIT_PEAK);
}

/** Pitch-dropping sine body + filtered noise click: the "thumb on thumb" family. */
function impact(sr: number, secs: number, f0: number, f1: number, decay: number, click: number, clickHz: number, seed: number) {
  return render(sr, secs, () => {
    const o = new Osc(sr), nz = noiseSource(seed), lp = new Biquad('lowpass', sr, clickHz, 0.8);
    return (t) => {
      const f = f1 + (f0 - f1) * Math.exp(-t / 0.03);
      return o.next(f) * env(t, 0.002, decay) + click * lp.run(nz()) * env(t, 0.0005, 0.012);
    };
  });
}

/** Band-passed noise sweep. */
function sweep(sr: number, secs: number, fa: number, fb: number, q: number, seed: number, peakAt = 0.4) {
  return render(sr, secs, () => {
    const nz = noiseSource(seed), bp = new Biquad('bandpass', sr, fa, q);
    return (t) => {
      bp.set(fa * Math.pow(fb / fa, t / secs), q);
      return bp.run(nz()) * swell(t, secs, peakAt);
    };
  });
}

/** Glottal-ish saw through two formant band-passes: a vocal placeholder, clearly not a voice. */
function vowel(sr: number, secs: number, pitch: (t: number) => number, f1: number, f2: number, amp: (t: number) => number) {
  return render(sr, secs, () => {
    const o = new Osc(sr, saw), b1 = new Biquad('bandpass', sr, f1, 6), b2 = new Biquad('bandpass', sr, f2, 8);
    return (t) => {
      const x = o.next(pitch(t));
      return (b1.run(x) + 0.6 * b2.run(x)) * amp(t);
    };
  });
}

/** Crowd: many noise "voices" through formant filters with slow amplitude wobble. */
function crowd(sr: number, secs: number, seed: number, centre: number, amp: (t: number) => number, bright = 1) {
  return render(sr, secs, () => {
    const nz = noiseSource(seed);
    const bands = [centre * 0.5, centre, centre * 1.9].map((f) => new Biquad('bandpass', sr, f, 1.2));
    const lp = new Biquad('lowpass', sr, 1800 * bright, 0.7);
    return (t) => {
      const x = nz();
      const wob = 0.75 + 0.25 * Math.sin(2 * Math.PI * 3.1 * t) * Math.sin(2 * Math.PI * 0.7 * t + 1);
      return lp.run(bands[0]!.run(x) + bands[1]!.run(x) + 0.5 * bands[2]!.run(x)) * wob * amp(t);
    };
  });
}

function karplus(sr: number, secs: number, hz: number, seed: number, damp = 0.996) {
  const n = Math.round(sr * secs), len = Math.max(2, Math.round(sr / hz));
  const line = new Float32Array(len), nz = noiseSource(seed), out = new Float32Array(n);
  for (let i = 0; i < len; i++) line[i] = nz();
  for (let i = 0; i < n; i++) {
    const j = i % len, k = (i + 1) % len;
    out[i] = line[j]!;
    line[j] = damp * 0.5 * (line[j]! + line[k]!);
  }
  return normalize(out, KIT_PEAK);
}

const RENDER: Record<SoundId, (sr: number) => Float32Array> = {
  swish: (sr) => sweep(sr, 0.12, 900, 3200, 1.5, 11),
  squeak: (sr) => render(sr, 0.09, () => {
    const o = new Osc(sr);
    return (t) => o.next(1900 + 400 * (t / 0.09) + 60 * Math.sin(2 * Math.PI * 45 * t)) * swell(t, 0.09, 0.3);
  }),
  fumble: (sr) => render(sr, 0.16, () => {
    const nz = noiseSource(13), hp = new Biquad('highpass', sr, 2500, 0.7);
    return (t) => hp.run(nz()) * (env(t, 0.0005, 0.006) + 0.7 * env(t - 0.05, 0.0005, 0.006) + 0.5 * env(t - 0.11, 0.0005, 0.006));
  }),
  thud: (sr) => impact(sr, 0.18, 150, 65, 0.06, 0.5, 1800, 17),
  thump: (sr) => impact(sr, 0.3, 120, 48, 0.11, 0.6, 1200, 19),
  grunt: (sr) => vowel(sr, 0.22, (t) => 150 - 50 * t, 650, 1150, (t) => swell(t, 0.22, 0.15)),
  crack: (sr) => render(sr, 0.1, () => {
    const nz = noiseSource(23), bp = new Biquad('bandpass', sr, 2600, 3);
    return (t) => bp.run(nz()) * (env(t, 0.0003, 0.008) + 0.6 * env(t - 0.018, 0.0003, 0.01));
  }),
  slap: (sr) => render(sr, 0.16, () => {
    const nz = noiseSource(29), bp = new Biquad('bandpass', sr, 1600, 1.1), o = new Osc(sr);
    return (t) => 1.2 * bp.run(nz()) * env(t, 0.0005, 0.02) + 0.5 * o.next(180 - 400 * t) * env(t, 0.001, 0.04);
  }),
  ooh: (sr) => crowd(sr, 1.3, 31, 380, (t) => swell(t, 1.3, 0.35)),
  glint: (sr) => render(sr, 0.45, () => {
    const a = new Osc(sr), b = new Osc(sr);
    return (t) => (a.next(2637) + 0.6 * b.next(3951)) * env(t, 0.002, 0.12);
  }),
  whoosh: (sr) => sweep(sr, 0.22, 2400, 450, 1.2, 37, 0.3),
  slip: (sr) => render(sr, 0.38, () => {
    const o = new Osc(sr);
    return (t) => o.next(900 * Math.pow(0.33, t / 0.38) * (1 + 0.06 * Math.sin(2 * Math.PI * 14 * t))) * swell(t, 0.38, 0.1);
  }),
  warn: (sr) => render(sr, 0.32, () => {
    const o = new Osc(sr, square), lp = new Biquad('lowpass', sr, 1400, 0.7);
    return (t) => lp.run(o.next(440)) * (swell(t, 0.12, 0.2) + swell(t - 0.18, 0.12, 0.2));
  }),
  ringOn: (sr) => render(sr, 0.22, () => {
    const o = new Osc(sr);
    return (t) => o.next(600 * Math.pow(2, t / 0.22)) * swell(t, 0.22, 0.6);
  }),
  ringOff: (sr) => render(sr, 0.16, () => {
    const o = new Osc(sr);
    return (t) => o.next(900 * Math.pow(0.55, t / 0.16)) * swell(t, 0.16, 0.2);
  }),
  ringSlam: (sr) => render(sr, 0.6, () => {
    const o = new Osc(sr), nz = noiseSource(41), lp = new Biquad('lowpass', sr, 3000, 0.7);
    return (t) => o.next(40 + 50 * Math.exp(-t / 0.04)) * env(t, 0.002, 0.18) + 0.5 * lp.run(nz()) * env(t, 0.001, 0.09);
  }),
  crowdRise: (sr) => crowd(sr, 1.6, 43, 520, (t) => swell(t, 1.6, 0.75), 1.3),
  count: (sr) => vowel(sr, 0.36, (t) => 190 - 40 * t, 700, 1200, (t) => swell(t, 0.36, 0.2)),
  tick: (sr) => render(sr, 0.07, () => {
    const a = new Osc(sr), b = new Osc(sr);
    return (t) => (a.next(1000) + 0.5 * b.next(1580)) * env(t, 0.0005, 0.015);
  }),
  pop: (sr) => render(sr, 0.14, () => {
    const o = new Osc(sr), nz = noiseSource(47), hp = new Biquad('highpass', sr, 1500, 0.7);
    return (t) => o.next(300 + 2500 * t) * env(t, 0.001, 0.04) + 0.6 * hp.run(nz()) * env(t, 0.0005, 0.01);
  }),
  ropeTwang: (sr) => karplus(sr, 0.8, 98, 53),
  roar: (sr) => crowd(sr, 2.2, 59, 600, (t) => swell(t, 2.2, 0.25), 1.6),
  thudSoft: (sr) => impact(sr, 0.2, 110, 55, 0.07, 0.2, 700, 61),
  callout: (sr) => vowel(sr, 0.55, (t) => (t < 0.25 ? 210 : 170), 520, 1850, (t) => swell(t, 0.24, 0.2) + swell(t - 0.27, 0.28, 0.2)),
  gritSwell: (sr) => render(sr, 0.85, () => {
    const os = [new Osc(sr), new Osc(sr), new Osc(sr)];
    return (t) => (os[0]!.next(220) + os[1]!.next(277.2) + os[2]!.next(329.6)) * swell(t, 0.85, 0.8);
  }),
  sting: (sr) => render(sr, 0.6, () => {
    const os = [new Osc(sr, saw), new Osc(sr, saw), new Osc(sr, saw)], lp = new Biquad('lowpass', sr, 2000, 0.9);
    return (t) => lp.run((os[0]!.next(196) + os[1]!.next(246.9) + os[2]!.next(293.7)) / 3) * env(t, 0.01, 0.2);
  }),
  bell: (sr) => render(sr, 2.8, () => {
    const partials = [1, 2.76, 5.4, 8.93].map((m) => ({ o: new Osc(sr), f: 520 * m, a: 1 / m }));
    return (t) => partials.reduce((s, p) => s + p.a * p.o.next(p.f) * env(t, 0.001, 0.9 / Math.sqrt(p.f / 520)), 0);
  }),
  // 2 bars of stomp-stomp-clap at 128 BPM. Placeholder for the crowd chant (bible §9 chant intro / §7 bout won).
  chant: (sr) => render(sr, 3.75, () => {
    const beat = 60 / 128, o = new Osc(sr), nz = noiseSource(67), bp = new Biquad('bandpass', sr, 1400, 1);
    return (t) => {
      const k = Math.floor(t / beat), bt = t - k * beat, slot = k % 4;
      if (slot === 3) return 0;
      if (slot === 2) return 0.9 * bp.run(nz()) * (env(bt, 0.0005, 0.02) + 0.6 * env(bt - 0.012, 0.0005, 0.02));
      return o.next(50 + 60 * Math.exp(-bt / 0.03)) * env(bt, 0.002, 0.12);
    };
  }),
};

export function renderSound(id: SoundId, sampleRate: number): Float32Array {
  return RENDER[id](sampleRate);
}

/** Loopable crowd bed (the engine filters and levels it live from crowd intensity). */
export function renderCrowdBed(sampleRate: number, secs: number): Float32Array {
  const n = Math.round(sampleRate * secs), x = Math.round(sampleRate * 0.25);
  const raw = crowd(sampleRate, secs + 0.25, 71, 450, () => 1, 1.4);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = i < x ? raw[i]! * (i / x) + raw[n + i]! * (1 - i / x) : raw[i]!;
  return normalize(out, KIT_PEAK);
}
