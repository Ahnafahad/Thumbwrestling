import type { BoutOutcome, BoutParams, SimLike } from '../src/simlike.ts';
import { fnv1a } from '../src/hash.ts';

/**
 * Small deterministic stand-in for packages/sim (bible §13.3 contract). Integer-only.
 * State (Int32 × 8): frame, mixHash, x1, x2, grip1, grip2, winner (−1 running, 0 draw, 1, 2), rngState.
 *
 * - The mix hash folds every input of every frame in order, so ANY input difference changes the
 *   checksum: a missed rollback can't hide.
 * - Each non-zero input hurts the opponent's grip by (level + 1); grip 0 ends the bout early,
 *   otherwise the bell rings at `maxFrames` (≈ half the bouts end early with sparse random inputs).
 */
export type MockState = Int32Array;

const F = 0, H = 1, X1 = 2, X2 = 3, G1 = 4, G2 = 5, W = 6, R = 7;
const START_GRIP = 400;

export function createMockSim(maxFrames = 1800, simVersion = 'mock-1'): SimLike<MockState> {
  return {
    simVersion,
    maxFrames,
    init(p: BoutParams) {
      const s = new Int32Array(8);
      s[H] = (p.seed ^ Math.imul(p.bout + 1, 0x9e3779b1) ^ (p.styleP1 << 8) ^ (p.styleP2 << 16)) | 0;
      s[G1] = START_GRIP;
      s[G2] = START_GRIP;
      s[W] = -1;
      s[R] = p.seed | 0;
      return s;
    },
    step(prev, in1, in2) {
      if (prev[W] !== -1) throw new Error('step after bout end');
      const s = prev.slice();
      s[F]! += 1;
      s[H] = Math.imul(s[H]! ^ (in1 | (in2 << 8) | (s[F]! << 16)), 0x01000193) ^ (s[H]! >>> 13);
      s[R] = (Math.imul(s[R]!, 1103515245) + 12345) | 0;
      if (in1 !== 0) {
        s[X1] = clamp(s[X1]! + dirDelta(in1), -1000, 1000);
        s[G2] = Math.max(0, s[G2]! - (((in1 >> 1) & 7) + 1));
      }
      if (in2 !== 0) {
        s[X2] = clamp(s[X2]! + dirDelta(in2), -1000, 1000);
        s[G1] = Math.max(0, s[G1]! - (((in2 >> 1) & 7) + 1));
      }
      if (s[G1] === 0 || s[G2] === 0) s[W] = s[G1] === s[G2] ? 0 : s[G1] === 0 ? 2 : 1;
      else if (s[F]! >= maxFrames) s[W] = s[G1]! - s[G2]! >= 3 ? 1 : s[G2]! - s[G1]! >= 3 ? 2 : 0;
      return s;
    },
    frame: (s) => s[F]!,
    checksum: (s) => fnv1a(new Uint8Array(s.buffer, s.byteOffset, s.byteLength)),
    serialize: (s) => new Uint8Array(s.buffer.slice(s.byteOffset, s.byteOffset + s.byteLength)),
    deserialize: (b) => new Int32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)),
    outcome(s): BoutOutcome | null {
      const w = s[W]!;
      return w === -1 ? null : { winner: w as 0 | 1 | 2 };
    },
    /** dir (top 3 bits) must be 0..4 (none, up, down, left, right). */
    isValidInput: (b) => Number.isInteger(b) && b >= 0 && b <= 0xff && b >> 5 <= 4,
  };
}

function dirDelta(input: number): number {
  const dir = input >> 5;
  const mag = 10 + ((input >> 1) & 7) * 5;
  return dir === 1 ? mag : dir === 2 ? -mag : dir === 3 ? -mag >> 1 : dir === 4 ? mag >> 1 : 0;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
