import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp';

export const hash = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex').slice(0, 10);

export function run(cmd: string, args: string[]): string {
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.error) throw new Error(`${cmd}: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${cmd} failed: ${r.stderr.trim()}`);
  return r.stdout;
}

export type Pixels = { data: Uint8Array; width: number; height: number };

/** Decodes and shrinks to fit `max`. KTX2 needs sizes divisible by 4, so those are rounded. */
export async function pixels(image: Uint8Array, max: number, multipleOf = 1): Promise<Pixels> {
  const { width = 0, height = 0 } = await sharp(image).metadata();
  const k = Math.min(1, max / Math.max(width, height));
  const fit = (n: number) => Math.max(multipleOf, Math.round((n * k) / multipleOf) * multipleOf);
  const { data, info } = await sharp(image).resize(fit(width), fit(height), { fit: 'fill', kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
}

export async function toKtx2(p: Pixels, o: { srgb: boolean; normalMap?: boolean; flipY?: boolean }): Promise<Uint8Array> {
  const log = console.log; // the encoder prints its statistics
  console.log = () => {};
  const out = await encodeToKTX2(p.data, {
    imageDecoder: async () => p,
    // UASTC keeps normal maps intact; ETC1S is much smaller and fine for colour.
    isUASTC: !!o.normalMap, needSupercompression: !!o.normalMap, isNormalMap: !!o.normalMap,
    isPerceptual: o.srgb, isSetKTX2SRGBTransferFunc: o.srgb,
    qualityLevel: 200, compressionLevel: 2, generateMipmap: true, isYFlip: !!o.flipY, enableDebug: false,
  }).finally(() => { console.log = log; });
  if (out[1] !== 0x4b || out[2] !== 0x54 || out[3] !== 0x58) throw new Error('KTX2 encoder returned something else');
  return out;
}

/** With mipmaps. KTX2 counted at 8 bits per pixel, its size as ASTC 4x4 or BC7. */
export const textureGpuBytes = (w: number, h: number, format: 'webp' | 'ktx2'): number => Math.ceil(w * h * (format === 'ktx2' ? 1 : 4) * (4 / 3));
