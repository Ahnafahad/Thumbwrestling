// View-relative mapping (bible §6.1): screen swipe direction → sim direction, per camera.
//
// | Sim action               | Over-the-Knuckle (A) | Side Profile (B, default, you on the left) |
// | Toward (Jab / Lunge)     | up                   | right                                      |
// | Away (Tuck / Retreat)    | down                 | left                                       |
// | Lateral (Step / Flank)   | left / right         | up = far side, down = near side            |
//
// In Side Profile the camera sits on your right-hand side (that is what puts you on the left
// of the screen), so the far side is your LEFT and the near side is your RIGHT.
// Left-hand mode mirrors the presentation horizontally (you on the right in B, a mirrored image
// in A), so the swipe is mirrored horizontally before the same table is applied. That keeps the
// mapping literally "the thumb moves the way your finger moved" in every combination.

import { Dir } from './byte';

export type ScreenDir = 'up' | 'down' | 'left' | 'right';
export type CameraId = 'side' | 'knuckle';
export const DEFAULT_CAMERA: CameraId = 'side'; // D7

const TABLE: Record<CameraId, Record<ScreenDir, Exclude<Dir, 0>>> = {
  knuckle: { up: Dir.TOWARD, down: Dir.AWAY, left: Dir.LEFT, right: Dir.RIGHT },
  side: { right: Dir.TOWARD, left: Dir.AWAY, up: Dir.LEFT, down: Dir.RIGHT },
};

const MIRROR: Record<ScreenDir, ScreenDir> = { up: 'up', down: 'down', left: 'right', right: 'left' };

export function screenToSim(screen: ScreenDir, camera: CameraId, leftHand: boolean): Exclude<Dir, 0> {
  return TABLE[camera][leftHand ? MIRROR[screen] : screen];
}

/** Inverse, for onboarding prompts ("swipe RIGHT to lunge") and tests. */
export function simToScreen(dir: Exclude<Dir, 0>, camera: CameraId, leftHand: boolean): ScreenDir {
  const t = TABLE[camera];
  const s = (Object.keys(t) as ScreenDir[]).find((k) => t[k] === dir)!;
  return leftHand ? MIRROR[s] : s;
}

/** Nearest cardinal of a screen-space vector (y grows downward, as in DOM), ±45° sectors. */
export function cardinal(dx: number, dy: number): ScreenDir {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}
