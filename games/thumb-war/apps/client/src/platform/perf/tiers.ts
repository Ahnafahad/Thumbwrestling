// Quality tiers and automatic selection. Pure. Numbers are starting points [TUNE]: they were set
// without a real phone; confirm them with tools/bench.mjs on the §15.1 target devices.

export const TIERS = ['low', 'medium', 'high'] as const;
export type Tier = (typeof TIERS)[number];

export type TierSettings = {
  shadowMap: number;
  /** Crowd size and antialiasing are fixed when the page loads; the rest can change at runtime. */
  crowd: number;
  antialias: boolean;
  bokeh: number;
  /** Cap on device pixel ratio, before dynamic resolution. */
  pixelRatio: number;
  bloom: boolean;
};

export const TIER_SETTINGS: Record<Tier, TierSettings> = {
  // medium and high are the client shell's original phone and desktop settings, unchanged.
  low: { shadowMap: 512, crowd: 40, bokeh: 110, pixelRatio: 1.25, bloom: false, antialias: false },
  medium: { shadowMap: 1024, crowd: 60, bokeh: 220, pixelRatio: 1.5, bloom: false, antialias: false },
  high: { shadowMap: 2048, crowd: 90, bokeh: 360, pixelRatio: 2, bloom: true, antialias: true },
};

export type DeviceSignals = {
  coarsePointer: boolean;
  /** GB, Chromium only. */
  memory?: number;
  cores?: number;
  /** Unmasked WebGL renderer string, when the browser exposes it. */
  gpu?: string;
  maxTextureSize?: number;
};

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const OLD_MOBILE_GPU = /adreno\D*[2-5]\d\d\b|mali-(4\d\d|t\d+|g3\d|g5[1-2])\b|powervr (sgx|rogue)|videocore/i;

export const isSoftwareGpu = (gpu = ''): boolean => SOFTWARE.test(gpu);

export function selectTier(s: DeviceSignals): Tier {
  if (isSoftwareGpu(s.gpu) || OLD_MOBILE_GPU.test(s.gpu ?? '')) return 'low';
  if ((s.memory ?? 8) <= 2 || (s.cores ?? 8) <= 2 || (s.maxTextureSize ?? 8192) < 4096) return 'low';
  if (s.coarsePointer) return 'medium';
  return (s.memory ?? 8) <= 4 && (s.cores ?? 8) <= 4 ? 'medium' : 'high';
}

export const lowerTier = (t: Tier): Tier | null => TIERS[TIERS.indexOf(t) - 1] ?? null;
export const isTier = (v: unknown): v is Tier => TIERS.includes(v as Tier);
