import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { BUDGET, type AudioSpec, type TextureSpec } from './config.ts';
import { pixels, run, textureGpuBytes, toKtx2 } from './tools.ts';

export async function buildTexture(source: Uint8Array, spec: TextureSpec) {
  const max = { ...BUDGET.texture, ...spec.budget };
  const format = spec.format ?? 'webp';
  const colorSpace = spec.colorSpace ?? 'srgb';
  const p = await pixels(source, max.size, format === 'ktx2' ? 4 : 1);
  const bytes = format === 'ktx2'
    ? await toKtx2(p, { srgb: colorSpace === 'srgb', flipY: true }) // see client parsers.ts
    : new Uint8Array(await sharp(p.data, { raw: { width: p.width, height: p.height, channels: 4 } }).webp({ quality: 90 }).toBuffer());
  if (bytes.length > max.bytes) throw new Error(`bytes: ${bytes.length}, budget ${max.bytes}`);
  return { bytes, format, colorSpace, width: p.width, height: p.height, gpuBytes: textureGpuBytes(p.width, p.height, format) };
}

/** Opus in WebM, plus MP3 for browsers without it. `bitexact` keeps the output, and so its hash, stable. */
export function buildAudio(file: string, spec: AudioSpec) {
  const max = { ...BUDGET.audio, ...spec.budget };
  const channels = spec.channels ?? 1;
  const kbps = spec.kbps ?? (channels === 1 ? 64 : 96);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tw-audio-'));
  try {
    const encode = (out: string, args: string[]) => {
      run('ffmpeg', ['-y', '-v', 'error', '-i', file, '-vn', '-map_metadata', '-1', '-ac', String(channels), '-ar', '48000', ...args, '-fflags', '+bitexact', '-flags:a', '+bitexact', path.join(dir, out)]);
      return new Uint8Array(fs.readFileSync(path.join(dir, out)));
    };
    const bytes = encode('a.webm', ['-c:a', 'libopus', '-b:a', `${kbps}k`]);
    const fallback = encode('a.mp3', ['-c:a', 'libmp3lame', '-b:a', `${Math.max(64, Math.round(kbps * 1.33))}k`]);
    const seconds = Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));
    if (!(seconds <= max.seconds)) throw new Error(`length ${seconds} s, budget ${max.seconds} s`);
    if (bytes.length > max.bytes) throw new Error(`bytes: ${bytes.length}, budget ${max.bytes}`);
    return { bytes, fallback, seconds: Math.round(seconds * 1000) / 1000, channels };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
