// One byte per player per frame (bible §5.2): bits 0-2 dir, bit 3 tier, bits 4-6 level, bit 7 tap/flick.
// The byte is in the player's OWN frame (up = toward the opponent); the sim mirrors P2 into world space.

export const Dir = { none: 0, up: 1, down: 2, left: 3, right: 4 } as const;
export type DirCode = (typeof Dir)[keyof typeof Dir];

export interface DecodedInput {
  dir: number;
  full: boolean;
  level: number;
  /** tap (dir none) or flick (dir up) */
  tap: boolean;
}

export const NO_INPUT = 0;

export function encodeInput(dir: number, full = false, level = 4, tap = false): number {
  return (dir & 7) | (full ? 8 : 0) | ((level & 7) << 4) | (tap ? 128 : 0);
}

export const swipe = (dir: DirCode, full = false, level = 4): number => encodeInput(dir, full, level);
export const TAP = encodeInput(Dir.none, false, 0, true);
export const FLICK = encodeInput(Dir.up, false, 0, true);

export function decodeInput(b: number): DecodedInput {
  return { dir: b & 7, full: (b & 8) !== 0, level: (b >> 4) & 7, tap: (b & 128) !== 0 };
}

/** Valid bytes: dir 0..4; a byte with no direction carries no tier or level (anti-cheat sanity limit, §14). */
export function isValidInput(b: number): boolean {
  if (!Number.isInteger(b) || b < 0 || b > 255) return false;
  const d = b & 7;
  if (d > 4) return false;
  if (d === 0 && (b & 0x78) !== 0) return false;
  return true;
}

/** Unit direction in the player's own frame (x right, y toward the opponent). */
export function dirVector(dir: number): readonly [number, number] {
  switch (dir) {
    case Dir.up: return [0, 1];
    case Dir.down: return [0, -1];
    case Dir.left: return [-1, 0];
    case Dir.right: return [1, 0];
    default: return [0, 0];
  }
}
