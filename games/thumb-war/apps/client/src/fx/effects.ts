// Maps sim events (bible §4.10) to presentation (§7 game-feel table) through the deduping
// dispatcher. Sim-side hit-stop already freezes both thumbs; everything here is cosmetic.
// Sound is not here: @thumb-war/audio reads the sim's events itself (see main.ts `tick`).

import * as THREE from 'three';
import { CAMERA_FEEL } from '../config/framing';
import type { HapticName } from '../platform/mobile/haptics';
import type { CameraRig } from '../render/cameras';
import { simToWorld } from '../render/fighters';
import type { SimEvent } from '../sim/api';
import type { EventDispatcher } from './dispatcher';
import type { Vfx } from './vfx';

export type FeelHooks = {
  vfx: Vfx;
  rig: CameraRig;
  tips: () => readonly [THREE.Vector3, THREE.Vector3];
  /** Platform haptics (named patterns; the platform checks the setting and support). */
  haptic: (name: HapticName) => void;
  /** Banner / HUD callouts (phase changes, pin count). */
  callout: (e: SimEvent) => void;
  log?: (e: SimEvent) => void;
};

export function wireEffects(d: EventDispatcher, h: FeelHooks): void {
  const at = (e: SimEvent) => (e.x !== undefined && e.y !== undefined ? simToWorld(e.x, e.y, 600) : h.tips()[e.player].clone());
  const T = CAMERA_FEEL.trauma;
  d.on('hitNudge', (e) => { h.vfx.sparksAt(at(e), 6, 0xffd27a); h.rig.addTrauma(T.nudge); });
  d.on('hitPress', (e) => { const p = at(e); h.vfx.burst(p, 1, 0xfff3c4); h.vfx.sparksAt(p, 14, 0xffd27a); h.rig.addTrauma(T.press); h.haptic('press'); });
  d.on('clashEven', (e) => { const p = at(e); h.vfx.burst(p, 1.1, 0xffffff); h.vfx.flashAt(p, 0.6); h.rig.addTrauma(T.clash); h.haptic('clash'); });
  d.on('parry', (e) => { const p = at(e); h.vfx.burst(p, 1.5, 0xbff8f2); h.vfx.sparksAt(p, 24, 0xffffff, 0.35); h.rig.addTrauma(T.parry); h.rig.parryTilt(); h.haptic('parry'); });
  d.on('slip', (e) => { h.vfx.sweat(h.tips()[e.player]); h.rig.addTrauma(T.slip); });
  d.on('pinLanded', (e) => { const p = at(e); h.vfx.burst(p, 1.3, 0xf2b33a); h.rig.addTrauma(T.pin); h.haptic('pin'); h.callout(e); });
  d.on('beat', (e) => { h.vfx.sparksAt(h.tips()[e.player === 0 ? 1 : 0], 16, 0xf2b33a, 0.2, 0.2); h.callout(e); });
  d.on('kickOut', (e) => { const p = h.tips()[e.player].clone(); h.vfx.burst(p, 1.4, 0xbff8f2); h.rig.addTrauma(T.kickOut); h.callout(e); });
  d.on('reversal', (e) => { h.callout(e); });
  d.on('phaseChange', (e) => { h.callout(e); });
  d.on('bell', (e) => { h.callout(e); });
  d.on('boutEnd', (e) => { h.callout(e); });
  if (h.log) d.on('*', h.log);
}
