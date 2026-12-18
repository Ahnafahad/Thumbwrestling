// Integer-only helpers. Every value the sim stores is an integer well inside ±2^31, and every intermediate
// product stays under 2^53, so IEEE doubles compute them exactly and identically on every JS engine.

/** Truncating integer division (same as C). */
export const idiv = (a: number, b: number): number => Math.trunc(a / b) + 0; // + 0 folds -0 into 0

/** floor(sqrt(n)) for 0 ≤ n < 2^53, by integer Newton iteration (no Math.sqrt in the sim). */
export function isqrt(n: number): number {
  if (n <= 0) return 0;
  if (n < 4) return 1;
  let x = n;
  let y = Math.floor((x + 1) / 2);
  while (y < x) {
    x = y;
    y = Math.floor((x + Math.floor(n / x)) / 2);
  }
  return x;
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export const dist2 = (ax: number, ay: number, bx: number, by: number): number => {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
};

/** Moves `v` toward `target` by at most `rate`. */
export const approach = (v: number, target: number, rate: number): number =>
  v < target ? Math.min(v + rate, target) : Math.max(v - rate, target);

/** Seeded 32-bit PRNG (mulberry32). Integer ops only; used by bots and tools, never by the fight rules. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

/** Uniform integer in [lo, hi] from a rng() stream. */
export const randInt = (next: () => number, lo: number, hi: number): number => lo + (next() % (hi - lo + 1));
