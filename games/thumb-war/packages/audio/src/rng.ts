// Seeded RNG for presentation variation. Variation is derived from the event itself, so a rollback re-sim that
// re-emits the same event would pick the same pitch/volume (and the ledger stops it replaying anyway).

/** mulberry32: small, fast, good enough for audio jitter. Returns floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mix(h: number, x: number): number {
  h = Math.imul(h ^ (x >>> 0), 0x01000193) >>> 0;
  h ^= h >>> 13;
  return Math.imul(h, 0x5bd1e995) >>> 0;
}

/** FNV/murmur-style hash of an event identity plus a salt (cue index). */
export function hashEvent(seed: number, frame: number, type: string, player: number, salt: number): number {
  let h = 0x811c9dc5 ^ (seed >>> 0);
  h = mix(h, frame);
  for (let i = 0; i < type.length; i++) h = mix(h, type.charCodeAt(i));
  h = mix(h, player + 2);
  h = mix(h, salt + 0x9e37);
  return h >>> 0;
}

/** Uniform in [-range, +range]. */
export function jitter(rng: () => number, range: number): number {
  return (rng() * 2 - 1) * range;
}
