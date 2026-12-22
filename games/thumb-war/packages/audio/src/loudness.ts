// ITU-R BS.1770-4 integrated loudness (K-weighting, 400 ms blocks, 75 % overlap, absolute -70 LKFS and relative
// -10 LU gates) and sample peak. Used offline by tests and the loudness report, never in the live engine.

import { Biquad } from './dsp.ts';

function kWeight(x: Float32Array, sr: number): Float64Array {
  // Stage 1: high shelf (+4 dB above ~1.7 kHz); stage 2: RLB high-pass (~38 Hz). Constants from pyloudnorm.
  const shelf = new Biquad('highshelf', sr, 1681.974450955533, 0.7071752369554196, 3.999843853973347);
  const hp = new Biquad('highpass', sr, 38.13547087602444, 0.5003270373238773);
  const y = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = hp.run(shelf.run(x[i]!));
  return y;
}

/** Integrated loudness in LUFS of L/R(/mono) channels (weights 1.0). -Infinity if everything is gated out. */
export function integratedLoudness(channels: readonly Float32Array[], sr: number): number {
  const weighted = channels.map((c) => kWeight(c, sr));
  const n = weighted[0]?.length ?? 0;
  const block = Math.round(0.4 * sr), hop = Math.round(0.1 * sr);
  const blocks: number[] = [];
  for (let start = 0; start + block <= n; start += hop) {
    let z = 0;
    for (const w of weighted) {
      let s = 0;
      for (let i = start; i < start + block; i++) s += w[i]! * w[i]!;
      z += s / block;
    }
    blocks.push(z);
  }
  const lk = (z: number) => -0.691 + 10 * Math.log10(z);
  const abs = blocks.filter((z) => z > 0 && lk(z) > -70);
  if (abs.length === 0) return -Infinity;
  const relGate = lk(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const rel = abs.filter((z) => lk(z) > relGate);
  return lk(rel.reduce((a, b) => a + b, 0) / rel.length);
}

/** Sample peak in dBFS (true peak needs oversampling; this is a lower bound, keep ≥ 1 dB extra margin). */
export function samplePeakDb(channels: readonly Float32Array[]): number {
  let m = 0;
  for (const c of channels) for (const x of c) m = Math.max(m, Math.abs(x));
  return m > 0 ? 20 * Math.log10(m) : -Infinity;
}
