// Measures the placeholder mix of a representative bout: integrated loudness (BS.1770) and sample peak.
// Usage: node scripts/loudness-report.ts [out.wav]   (writes a 16-bit mono WAV to cross-check with ffmpeg ebur128)

import { writeFileSync } from 'node:fs';
import { LOUDNESS_TRIM_DB } from '../src/engine.ts';
import { integratedLoudness, samplePeakDb } from '../src/loudness.ts';
import { mixTimeline, representativeBout } from '../src/offline-mix.ts';

const SR = 48000;
const mix = mixTimeline(representativeBout(), { sampleRate: SR });
const lufs = integratedLoudness([mix], SR), peak = samplePeakDb([mix]);
console.log(`trim ${LOUDNESS_TRIM_DB} dB → integrated ${lufs.toFixed(2)} LUFS, sample peak ${peak.toFixed(2)} dBFS (target -18 ±2 LUFS, peak ≤ -1)`);
console.log(`suggested LOUDNESS_TRIM_DB for -18 LUFS: ${(LOUDNESS_TRIM_DB + (-18 - lufs)).toFixed(1)}`);

const out = process.argv[2];
if (out) {
  const data = Buffer.alloc(44 + mix.length * 2);
  data.write('RIFF', 0); data.writeUInt32LE(36 + mix.length * 2, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22); data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36);
  data.writeUInt32LE(mix.length * 2, 40);
  for (let i = 0; i < mix.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[i]!)) * 32767), 44 + i * 2);
  writeFileSync(out, data);
  console.log(`wrote ${out}`);
}
