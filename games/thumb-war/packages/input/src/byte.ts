// 1-byte frame input (bible §5.2, §13.3): dir(3) | tier(1) | level(3) | tap/flick(1)
//
//   bit 7 6 5   4     3 2 1    0
//       dir     tier  level    act
//
// `dir` is in the player's OWN frame (sim space), never screen space, so the byte is
// camera-independent (§6.1). The sim mirrors P2 into world space.
//
// The `act` bit has two meanings, decided by `dir`:
//   dir = NONE   + act → ACTION: a tap (touch) or Space (keyboard). Pin when the ring is lit,
//                        kick-out when pinned (keyboard players have no flick).
//   dir = TOWARD + act → FLICK: a fast upward screen flick. Kick-out when pinned; the sim must
//                        IGNORE it otherwise (the same gesture already committed a normal swipe
//                        a few ms earlier, so it is never a new move and never a fumble).
// Any other combination with `act` set is invalid. 0x00 means "no input this frame".

export const Dir = { NONE: 0, TOWARD: 1, AWAY: 2, LEFT: 3, RIGHT: 4 } as const;
export type Dir = (typeof Dir)[keyof typeof Dir];
export type Tier = 0 | 1; // 0 = half (Jab/Tuck/Step), 1 = full (Lunge/Retreat/Flank)

export type Decoded =
  | { kind: 'none' }
  | { kind: 'swipe'; dir: Exclude<Dir, 0>; tier: Tier; level: number }
  | { kind: 'action' }
  | { kind: 'flick' };

export const NO_INPUT = 0x00;
export const ACTION = 0x01; // dir NONE, act
export const FLICK = (Dir.TOWARD << 5) | 1; // 0x21

export function encodeSwipe(dir: Exclude<Dir, 0>, tier: Tier, level: number): number {
  if (dir < 1 || dir > 4) throw new RangeError(`bad dir ${dir}`);
  if (!Number.isInteger(level) || level < 0 || level > 7) throw new RangeError(`bad level ${level}`);
  return ((dir << 5) | (tier << 4) | (level << 1)) & 0xff;
}

export function decode(byte: number): Decoded {
  const b = byte & 0xff;
  if (b === NO_INPUT) return { kind: 'none' };
  const dir = (b >> 5) & 7;
  const act = b & 1;
  if (act) {
    if (b === ACTION) return { kind: 'action' };
    if (b === FLICK) return { kind: 'flick' };
    return { kind: 'none' }; // invalid → treated as no input
  }
  if (dir < 1 || dir > 4) return { kind: 'none' };
  return { kind: 'swipe', dir: dir as Exclude<Dir, 0>, tier: ((b >> 4) & 1) as Tier, level: (b >> 1) & 7 };
}

/** True for every byte a well-behaved client can send (server/peer validation, §14). */
export function isValidByte(byte: number): boolean {
  if (!Number.isInteger(byte) || byte < 0 || byte > 255) return false;
  return byte === NO_INPUT || decode(byte).kind !== 'none';
}

export function describe(byte: number): string {
  const d = decode(byte);
  if (d.kind !== 'swipe') return d.kind;
  const names = ['', 'toward', 'away', 'left', 'right'];
  return `${names[d.dir]}/${d.tier ? 'full' : 'half'}/L${d.level}`;
}
