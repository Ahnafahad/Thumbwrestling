// Client side of @thumb-war/audio (packages/audio/README.md). The engine owns every game sound: it reads
// the sim's raw events per step (rollback-safe ledger), so the effects code never plays sounds itself.
// This file maps the player's Settings (0…1 sliders, bible §9) onto the engine's dB settings and keeps
// the one engine instance.
import { AudioEngine, DEFAULT_SETTINGS, sliderToDb, type AudioSettings, type SimEventLike } from '@thumb-war/audio';

export type VolumeSettings = { volSfx: number; volMusic: number; volAnnouncer: number; muted: boolean };

/** Sliders → engine settings. The crowd shares the "Music & crowd" slider (§9 lists three volumes). */
export function audioSettingsFrom(s: VolumeSettings): Partial<AudioSettings> {
  const musicDb = sliderToDb(s.volMusic);
  return {
    sfxDb: sliderToDb(s.volSfx),
    musicDb: musicDb + DEFAULT_SETTINGS.musicDb,
    announcerDb: sliderToDb(s.volAnnouncer),
    crowdDb: musicDb + DEFAULT_SETTINGS.crowdDb,
    muted: s.muted,
  };
}

/** Hit-stop per event, keyed like the engine's ledger (`f:type:p`), from the bout's hit-stop after the step. */
export function hitstopFor(events: readonly SimEventLike[], hitstop: number): Record<string, number> | undefined {
  if (hitstop <= 0 || events.length === 0) return undefined;
  const out: Record<string, number> = {};
  for (const e of events) out[`${e.f}:${e.type}:${e.p}`] = hitstop;
  return out;
}

export function createAudio(opts: {
  seed: number;
  settings: VolumeSettings;
  onCaption: (key: string, text: string, delaySec: number) => void;
  onCaptionCancel: (key: string) => void;
}): AudioEngine {
  return new AudioEngine({
    seed: opts.seed,
    settings: audioSettingsFrom(opts.settings),
    // Side Profile (D7 default): you on the left. Final panning waits for the camera presets (D3/D7 reopened).
    playerPan: [-0.3, 0.3],
    onCaption: (c) => opts.onCaption(c.key, c.text, c.delaySec),
    onCaptionCancel: opts.onCaptionCancel,
  });
}

type Ctx = Pick<AudioContext, 'resume' | 'addEventListener' | 'removeEventListener'> & { readonly state: string };

/**
 * iOS moves an AudioContext to 'interrupted' for calls, Siri and other apps' audio, and may leave it
 * 'suspended' afterwards. When that happens while the page is visible, try to resume at once; if the
 * browser refuses (no gesture), the platform's activation hook unlocks it on the next tap.
 */
export function resumeAfterInterruption(ctx: Ctx, visible: () => boolean): () => void {
  const onChange = () => {
    if ((ctx.state === 'interrupted' || ctx.state === 'suspended') && visible()) void ctx.resume().catch(() => {});
  };
  ctx.addEventListener('statechange', onChange);
  return () => ctx.removeEventListener('statechange', onChange);
}
