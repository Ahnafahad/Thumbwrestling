// Tiny offline DSP toolbox for the procedural placeholder kit and the loudness meter. Pure functions only.

import { mulberry32 } from './rng.ts';

export type BiquadType = 'lowpass' | 'highpass' | 'bandpass' | 'highshelf';

/** RBJ cookbook biquad, transposed direct form II. */
export class Biquad {
  private b0 = 1; private b1 = 0; private b2 = 0; private a1 = 0; private a2 = 0;
  private z1 = 0; private z2 = 0;
  readonly type: BiquadType;
  readonly sr: number;

  constructor(type: BiquadType, sr: number, freq: number, q = 0.7071, gainDb = 0) {
    this.type = type;
    this.sr = sr;
    this.set(freq, q, gainDb);
  }

  set(freq: number, q = 0.7071, gainDb = 0): void {
    const w = (2 * Math.PI * Math.min(freq, this.sr * 0.49)) / this.sr;
    const cos = Math.cos(w), sin = Math.sin(w), alpha = sin / (2 * q);
    let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
    switch (this.type) {
      case 'lowpass': b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = b0; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; break;
      case 'highpass': b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = b0; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; break;
      case 'bandpass': b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; break;
      case 'highshelf': {
        const A = Math.pow(10, gainDb / 40), s = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) + (A - 1) * cos + s); b1 = -2 * A * ((A - 1) + (A + 1) * cos); b2 = A * ((A + 1) + (A - 1) * cos - s);
        a0 = (A + 1) - (A - 1) * cos + s; a1 = 2 * ((A - 1) - (A + 1) * cos); a2 = (A + 1) - (A - 1) * cos - s;
        break;
      }
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  }

  run(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

export function noiseSource(seed: number): () => number {
  const r = mulberry32(seed);
  return () => r() * 2 - 1;
}

/** Exponential decay envelope with a short linear attack. */
export function env(t: number, attack: number, decay: number): number {
  if (t < 0) return 0;
  if (t < attack) return t / attack;
  return Math.exp(-(t - attack) / decay);
}

/** Smooth swell (rise then fall) over `dur` seconds: sin² window with an adjustable peak position. */
export function swell(t: number, dur: number, peakAt = 0.5): number {
  if (t < 0 || t > dur) return 0;
  const x = t / dur;
  const y = x < peakAt ? x / peakAt : 1 - (x - peakAt) / (1 - peakAt);
  return Math.sin((y * Math.PI) / 2) ** 2;
}

export function normalize(buf: Float32Array, peak: number): Float32Array {
  let m = 0;
  for (const x of buf) m = Math.max(m, Math.abs(x));
  if (m > 0) for (let i = 0; i < buf.length; i++) buf[i] = (buf[i]! * peak) / m;
  return buf;
}

/** Phase-accumulating oscillator; `shape` maps phase 0…1 to −1…1. */
export class Osc {
  private phase = 0;
  readonly sr: number;
  readonly shape: (p: number) => number;
  constructor(sr: number, shape: (p: number) => number = (p) => Math.sin(2 * Math.PI * p)) {
    this.sr = sr;
    this.shape = shape;
  }
  next(freq: number): number {
    const y = this.shape(this.phase);
    this.phase += freq / this.sr;
    this.phase -= Math.floor(this.phase);
    return y;
  }
}

export const saw = (p: number) => 2 * p - 1;
export const square = (p: number) => (p < 0.5 ? 1 : -1);
