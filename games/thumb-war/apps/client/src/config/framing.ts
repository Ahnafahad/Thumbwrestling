// ALL camera framing and sim→world placement values live here (one file to retune after the G1
// grip measurements and the Blender blockout). Units: metres, degrees. World: Y up; P1 (you) on
// −Z, the opponent on +Z, so "toward the opponent" is +Z. Sim x (player's right) is world −X.

export type CameraPreset = {
  id: string;
  name: string;
  /** 0 = behind your hand looking at the opponent; 90 = from your right-hand side. */
  yaw: number;
  /** Degrees above horizontal. */
  pitch: number;
  dist: number;
  look: readonly [number, number, number];
  /** Vertical FOV in landscape. */
  fov: number;
  /** Vertical FOV cap for portrait phones (FOV widens with 1/aspect so both tips stay framed). */
  portraitFovMax: number;
  /** How strongly the rig follows the contact midpoint (0 = locked). §6.2 */
  follow: number;
};

export const CAMERAS = {
  // B, default play camera (D7). Your hand on the left.
  side: { id: 'side', name: 'Side Profile', yaw: 90, pitch: 15, dist: 0.6, look: [0, 0.1, 0], fov: 30, portraitFovMax: 52, follow: 0.35 },
  // A, selectable alternative.
  knuckle: { id: 'knuckle', name: 'Over-the-Knuckle', yaw: 0, pitch: 48, dist: 0.6, look: [0, 0.1, 0.01], fov: 34, portraitFovMax: 58, follow: 0.25 },
  // Intro (chant), replays and win screen only. Low 3/4 from the side: anything near yaw 0/180 sits
  // inside a forearm (both arms run along Z).
  hero: { id: 'hero', name: 'Hero Low Angle', yaw: 62, pitch: 8, dist: 0.4, look: [0, 0.12, 0], fov: 44, portraitFovMax: 70, follow: 0 },
  broadcast: { id: 'broadcast', name: 'Ringside Broadcast', yaw: 118, pitch: 22, dist: 0.85, look: [0, 0.1, 0], fov: 30, portraitFovMax: 60, follow: 0 },
} as const satisfies Record<string, CameraPreset>;
export type CameraKey = keyof typeof CAMERAS;

export const CAMERA_FEEL = {
  /** §6.2: the rig never moves during the first 4 f after any input. */
  freezeFramesAfterInput: 4,
  /** Seconds for preset-to-preset blends (intro → play → result). */
  blendSeconds: 0.9,
  pinPushIn: 0.82, // distance multiplier while a pin is on
  parryDutchDeg: 4,
  trauma: { nudge: 0.08, press: 0.4, clash: 0.35, parry: 0.7, pin: 0.3, kickOut: 0.5, slip: 0.2 },
  maxShakeM: 0.006,
  maxShakeRollDeg: 1.6,
};

// ---- sim → world ----
export const WORLD = {
  /** Metres per sim unit on the ground plane (x, y). [VERIFY:G1] */
  unit: 0.00012,
  /** Tip height: world Y = tipY0 + h × tipHUnit. */
  tipY0: 0.072,
  tipHUnit: 0.00006,
  /** Contact disc radius (m) at h = 0, shrinking as the tip rises (§6.3). */
  discR: 0.012,
};

// ---- hand placement (stand-in and .glb alike) ----
export const HANDS = {
  /** Wrist position of YOUR hand (the opponent's is mirrored through the origin and turned 180°). */
  wrist: [0.0, 0.0, -0.105] as const,
  /** Fist lean: the whole hand follows the thumb tip by this fraction (cartoon reach). */
  lean: 0.38,
  leanMax: 0.045,
  /** Interpolation of the idle bob (presentation only). */
  bobM: 0.0012,
  /** Anticipation pull-back for startup frames, in sim units, per move (§6.3: Lunge > Jab). */
  windup: { jab: 60, lunge: 170, flank: 120, step: 40, tuck: 0, retreat: 0, counter: 40, pin: 80 } as Record<string, number>,
};
