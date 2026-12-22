// Desktop / accessibility input (bible §5.1): WASD or arrows = direction (screen-relative, so it
// goes through the same view mapping as touch), hold Shift = long tier, Space = pin / kick-out.
// Bind by physical key (`KeyboardEvent.code`) so WASD stays in place on AZERTY/Dvorak.

import { ACTION, encodeSwipe, type Dir, type Tier } from './byte';
import { screenToSim, type ScreenDir } from './mapping';
import type { Emit, ViewSettings } from './recognizer';

const KEYS: Record<string, ScreenDir> = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};
export const ACTION_KEYS: readonly string[] = ['Space'];

/** Keys carry no swipe length, so they use a fixed level per tier. [TUNE] */
export const KEY_LEVEL: Record<Tier, number> = { 0: 4, 1: 4 };

export type KeyPress = { code: string; shift: boolean; repeat: boolean; t: number };

/** Returns the byte for a key press, or null if the key is not a game key (or is auto-repeat). */
export function keyToEmit(k: KeyPress, view: ViewSettings): Emit | null {
  if (k.repeat) return null; // one press = one move; held keys never mash
  if (ACTION_KEYS.includes(k.code)) return { t: k.t, byte: ACTION, kind: 'tap' };
  const screen = KEYS[k.code];
  if (!screen) return null;
  const tier: Tier = k.shift ? 1 : 0;
  const dir: Exclude<Dir, 0> = screenToSim(screen, view.camera, view.leftHand);
  return { t: k.t, byte: encodeSwipe(dir, tier, KEY_LEVEL[tier]), kind: 'commit', screen, dir, tier };
}

export function isGameKey(code: string): boolean {
  return code in KEYS || ACTION_KEYS.includes(code);
}
