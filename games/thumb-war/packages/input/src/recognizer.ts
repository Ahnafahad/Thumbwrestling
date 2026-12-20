// Pure, latency-first gesture recognizer (bible §5.2). No DOM, no clocks: callers pass pointer
// samples with timestamps; the recognizer returns the bytes to send. Same samples → same bytes.
//
//   down ──travel ≥ 4 mm──▶ COMMIT half move immediately (nearest cardinal, view-relative)
//                 └─axis travel ≥ 11 mm within the upgrade window─▶ UPGRADE to the full move
//   down ──up before 4 mm and < 180 ms──▶ ACTION (tap: pin / kick-out)
//   down ──≥ 6 mm screen-up within 120 ms──▶ FLICK (kick-out; ignored by the sim unless pinned)
//
// One gesture produces at most: one commit, one upgrade, one flick, or one tap.

import { ACTION, FLICK, encodeSwipe, type Dir, type Tier } from './byte';
import { cardinal, screenToSim, type CameraId, type ScreenDir } from './mapping';

export type RecognizerConfig = {
  /** Reference phone width that distances are normalised to (§5.2). */
  refWidthMm: number;
  /** Clamp on the screen's short side in CSS px, so desktop mice need sane drag lengths. [TUNE] */
  minRefPx: number;
  maxRefPx: number;
  commitMm: number;
  fullMm: number;
  /** The upgrade must happen while the half move is in startup frames 1–3 (3 f ≈ 50 ms). [TUNE] */
  upgradeWindowMs: number;
  tapMaxMs: number;
  flickMm: number;
  flickMs: number;
  /** Ignore gestures starting this close to a screen edge (iOS back-swipe, Android nav). */
  edgeMarginPx: number;
  /** Swipe-length → level (0..7) ranges per tier, in mm of projected travel. [TUNE] */
  halfRangeMm: readonly [number, number];
  fullRangeMm: readonly [number, number];
  /** The half move commits before the swipe ends, so its length is projected from speed. [TUNE] */
  levelLookaheadMs: number;
};

export const DEFAULT_CONFIG: RecognizerConfig = Object.freeze({
  refWidthMm: 70,
  minRefPx: 320,
  maxRefPx: 480,
  commitMm: 4,
  fullMm: 11,
  upgradeWindowMs: 50,
  tapMaxMs: 180,
  flickMm: 6,
  flickMs: 120,
  edgeMarginPx: 24,
  halfRangeMm: [4, 11] as const,
  fullRangeMm: [11, 30] as const,
  levelLookaheadMs: 60,
});

export type Surface = {
  /** Gesture-zone size in CSS px (the viewport). */
  width: number;
  height: number;
  /** Shorter side of the device screen in CSS px (`min(screen.width, screen.height)`). */
  screenShortPx: number;
};

export type ViewSettings = { camera: CameraId; leftHand: boolean };

export type PointerSample = { type: 'down' | 'move' | 'up' | 'cancel'; id: number; t: number; x: number; y: number };

export type EmitKind = 'commit' | 'upgrade' | 'tap' | 'flick';
export type Emit = { t: number; byte: number; kind: EmitKind; screen?: ScreenDir; dir?: Exclude<Dir, 0>; tier?: Tier };

type Gesture = {
  id: number;
  ignored: boolean;
  t0: number;
  x0: number;
  y0: number;
  // previous and last sample, for speed
  px: number;
  py: number;
  pt: number;
  lx: number;
  ly: number;
  lt: number;
  commit: null | { screen: ScreenDir; dir: Exclude<Dir, 0>; t: number; full: boolean };
  flicked: boolean;
};

export type RecognizerState = { readonly gesture: Gesture | null };

export const initialState: RecognizerState = Object.freeze({ gesture: null });

export function mmPerPx(surface: Surface, cfg: RecognizerConfig = DEFAULT_CONFIG): number {
  const ref = Math.min(cfg.maxRefPx, Math.max(cfg.minRefPx, surface.screenShortPx || cfg.maxRefPx));
  return cfg.refWidthMm / ref;
}

export function levelFor(tier: Tier, projectedMm: number, cfg: RecognizerConfig = DEFAULT_CONFIG): number {
  const [lo, hi] = tier ? cfg.fullRangeMm : cfg.halfRangeMm;
  if (!(projectedMm > lo)) return 0;
  return Math.min(7, Math.floor(((projectedMm - lo) / (hi - lo)) * 8));
}

const AXIS: Record<ScreenDir, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** Feed one pointer sample. Returns the next state and the bytes produced by this sample. */
export function recognize(
  state: RecognizerState,
  s: PointerSample,
  surface: Surface,
  view: ViewSettings,
  cfg: RecognizerConfig = DEFAULT_CONFIG,
): { state: RecognizerState; out: Emit[] } {
  const g = state.gesture;
  const out: Emit[] = [];

  if (s.type === 'down') {
    if (g) return { state, out }; // one finger at a time; extra fingers are ignored
    const m = cfg.edgeMarginPx;
    const ignored = s.x < m || s.y < m || s.x > surface.width - m || s.y > surface.height - m;
    const ng: Gesture = { id: s.id, ignored, t0: s.t, x0: s.x, y0: s.y, px: s.x, py: s.y, pt: s.t, lx: s.x, ly: s.y, lt: s.t, commit: null, flicked: false };
    return { state: { gesture: ng }, out };
  }
  if (!g || s.id !== g.id) return { state, out };
  if (s.type === 'cancel') return { state: initialState, out };

  const k = mmPerPx(surface, cfg);
  const ng: Gesture = { ...g, px: g.lx, py: g.ly, pt: g.lt, lx: s.x, ly: s.y, lt: s.t };
  if (!g.ignored) {
    const dx = (s.x - g.x0) * k;
    const dy = (s.y - g.y0) * k;
    const travel = Math.hypot(dx, dy);
    const dt = Math.max(1, s.t - g.lt);
    const speedFor = (ax: readonly [number, number]) => Math.max(0, (((s.x - g.lx) * ax[0] + (s.y - g.ly) * ax[1]) * k) / dt);

    if (!ng.commit && travel >= cfg.commitMm) {
      const screen = cardinal(dx, dy);
      const ax = AXIS[screen];
      const along = dx * ax[0] + dy * ax[1];
      const projected = along + speedFor(ax) * cfg.levelLookaheadMs;
      const dir = screenToSim(screen, view.camera, view.leftHand);
      // A single sample that already passed 11 mm commits straight to the full move.
      const tier: Tier = along >= cfg.fullMm ? 1 : 0;
      ng.commit = { screen, dir, t: s.t, full: tier === 1 };
      out.push({ t: s.t, byte: encodeSwipe(dir, tier, levelFor(tier, projected, cfg)), kind: 'commit', screen, dir, tier });
    } else if (ng.commit && !ng.commit.full && s.t - ng.commit.t <= cfg.upgradeWindowMs) {
      const ax = AXIS[ng.commit.screen];
      const along = dx * ax[0] + dy * ax[1];
      if (along >= cfg.fullMm) {
        const projected = along + speedFor(ax) * cfg.levelLookaheadMs;
        ng.commit = { ...ng.commit, full: true };
        const { dir, screen } = ng.commit;
        out.push({ t: s.t, byte: encodeSwipe(dir, 1, levelFor(1, projected, cfg)), kind: 'upgrade', screen, dir, tier: 1 });
      }
    }
    if (!ng.flicked && s.t - g.t0 <= cfg.flickMs && -dy >= cfg.flickMm && cardinal(dx, dy) === 'up') {
      ng.flicked = true;
      out.push({ t: s.t, byte: FLICK, kind: 'flick' });
    }
    if (s.type === 'up' && !ng.commit && !ng.flicked && travel < cfg.commitMm && s.t - g.t0 < cfg.tapMaxMs) {
      out.push({ t: s.t, byte: ACTION, kind: 'tap' });
    }
  }
  return { state: s.type === 'up' ? initialState : { gesture: ng }, out };
}

/** Convenience for tests and bots: run a whole sample list. */
export function recognizeAll(samples: readonly PointerSample[], surface: Surface, view: ViewSettings, cfg: RecognizerConfig = DEFAULT_CONFIG): Emit[] {
  let st = initialState;
  const all: Emit[] = [];
  for (const s of samples) {
    const r = recognize(st, s, surface, view, cfg);
    st = r.state;
    all.push(...r.out);
  }
  return all;
}
