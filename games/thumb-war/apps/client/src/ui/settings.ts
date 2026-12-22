// Player settings (bible §9). Persisted per device in localStorage (a convenience: if storage is
// blocked the game still runs with defaults). Camera is presentation-only and never synced (§6.1).
import type { CameraId } from '@thumb-war/input';
import type { Format } from '../sim/match';
import { isBotKind, type BotKind } from '../sim/bot';

export type Settings = {
  camera: CameraId;
  format: Format;
  /** Last vs-AI opponent (bible §8). */
  opponent: BotKind;
  volSfx: number; // 0…1
  volMusic: number;
  volAnnouncer: number;
  /** Mutes every sound (the sliders keep their values). */
  muted: boolean;
  leftHand: boolean;
  reducedMotion: boolean;
  haptics: boolean;
  coachingBar: boolean;
  inputTrail: boolean;
  quickMatchPref: 'bo1' | 'bo3' | 'any';
};

const KEY = 'thumbwar.settings.v1';

export function defaults(prefersReducedMotion = false): Settings {
  return {
    camera: 'side', // D7
    format: 1,
    opponent: 'coach',
    volSfx: 0.8,
    volMusic: 0.5,
    volAnnouncer: 0.8,
    muted: false,
    leftHand: false,
    reducedMotion: prefersReducedMotion,
    haptics: true,
    coachingBar: true,
    inputTrail: false,
    quickMatchPref: 'any',
  };
}

/** Merges stored JSON over defaults, rejecting unknown or wrongly typed fields. */
export function sanitize(raw: unknown, base: Settings): Settings {
  const out = { ...base };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  if (r.camera === 'side' || r.camera === 'knuckle') out.camera = r.camera;
  if (r.format === 1 || r.format === 3) out.format = r.format;
  if (isBotKind(r.opponent)) out.opponent = r.opponent;
  for (const k of ['volSfx', 'volMusic', 'volAnnouncer'] as const) {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(1, Math.max(0, v));
  }
  for (const k of ['muted', 'leftHand', 'reducedMotion', 'haptics', 'coachingBar', 'inputTrail'] as const) if (typeof r[k] === 'boolean') out[k] = r[k] as boolean;
  if (r.quickMatchPref === 'bo1' || r.quickMatchPref === 'bo3' || r.quickMatchPref === 'any') out.quickMatchPref = r.quickMatchPref;
  return out;
}

export function loadSettings(): Settings {
  const base = defaults(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  try {
    return sanitize(JSON.parse(localStorage.getItem(KEY) ?? 'null'), base);
  } catch {
    return base;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked (private mode): settings last for this session only */
  }
}
