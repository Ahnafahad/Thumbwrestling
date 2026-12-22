// Thumb War audio engine: framework-free Web Audio.
//
// Graph:  voice (source → gain → panner) ─┐
//         crowd bed (loop → lowpass → gain)┤
//                      bus[sfx|announcer|crowd|music] (volume dB) → duck[bus] → master (dB + loudness trim)
//                      → limiter → output (mute) → destination
//
// The presentation layer calls `update()` after every sim advance with the events of the frames it just
// (re)simulated. The engine plays each (frame, type, player) once, cancels sounds whose event vanished after a
// rollback, and drives crowd intensity from the frame clock. It never writes to the sim (bible §4.1).

import { CrowdModel, crowdParams } from './crowd.ts';
import { resolveCues, type BusId, type PlannedVoice } from './cues.ts';
import { dbToGain } from './db.ts';
import { DuckController, type DuckBus } from './duck.ts';
import { FPS, type SimEventLike } from './events.ts';
import { renderCrowdBed, renderSound, type SoundId } from './kit.ts';
import { PlayLedger } from './ledger.ts';
import { VoicePool } from './voices.ts';

export interface AudioSettings {
  masterDb: number;
  musicDb: number;
  sfxDb: number;
  announcerDb: number;
  crowdDb: number;
  muted: boolean;
  /** fewer cosmetic sounds and a quieter crowd (accessibility, §15.3) */
  reducedAudio: boolean;
}

/** Defaults [TUNE]. The caller persists settings (bible §9) and passes them back in. */
export const DEFAULT_SETTINGS: Readonly<AudioSettings> = {
  masterDb: 0, musicDb: -6, sfxDb: 0, announcerDb: 0, crowdDb: -3, muted: false, reducedAudio: false,
};

/**
 * Master trim that puts a representative bout of the placeholder kit near -18 LUFS integrated (mobile target,
 * audio-design skill), measured by `npm run loudness`. Re-measure when the final audio pack lands. [TUNE]
 */
export const LOUDNESS_TRIM_DB = 1.5;

export interface DuckSettings { music: number; crowd: number; attackSec: number; releaseSec: number }
export const DEFAULT_DUCK: DuckSettings = { music: -12, crowd: -9, attackSec: 0.03, releaseSec: 0.4 };

export interface Caption { key: string; text: string; frame: number; delaySec: number }

export interface EngineOptions {
  /** Factory for the AudioContext, called on the first gesture. Tests pass a fake. */
  createContext?: () => AudioContext;
  settings?: Partial<AudioSettings>;
  /** variation seed (presentation only; e.g. the match seed) */
  seed?: number;
  maxVoices?: number;
  maxPerSound?: number;
  /** events older than this many frames behind the newest frame are dropped instead of played late */
  maxLateFrames?: number;
  /** ledger memory, frames; must cover the rollback window (bible §14: 8 f) with margin */
  ledgerFrames?: number;
  playerPan?: readonly [number, number];
  duck?: Partial<DuckSettings>;
  loudnessTrimDb?: number;
  onCaption?: (c: Caption) => void;
  onCaptionCancel?: (key: string) => void;
}

export interface FrameUpdate {
  /** every event of the frames [from, to] (after a rollback, the whole re-simulated range) */
  events: readonly SimEventLike[];
  from: number;
  /** the newest simulated frame ("now") */
  to: number;
  /** optional per-event hit-stop from the sim, keyed `${f}:${type}:${p}` */
  hitstop?: Readonly<Record<string, number>>;
}

export interface EngineGraph {
  bus: Record<BusId, GainNode>;
  duck: Record<BusId, GainNode>;
  master: GainNode;
  limiter: DynamicsCompressorNode;
  output: GainNode;
  crowdBed: { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } | null;
}

interface Voice {
  id: number;
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
  duckId: string | null;
  done: boolean;
}

interface Handle { voices: Voice[]; boostKey: string | null; captionKey: string | null }

const BUSES: readonly BusId[] = ['sfx', 'announcer', 'crowd', 'music'];
const UNLOCK_EVENTS = ['pointerdown', 'touchend', 'mousedown', 'keydown'] as const;
const RAMP = 0.02;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private g: EngineGraph | null = null;
  private s: AudioSettings;
  private readonly opts: EngineOptions;
  private readonly duckCfg: DuckSettings;
  private readonly ledger = new PlayLedger<Handle>();
  private readonly pool: VoicePool;
  private readonly duck = new DuckController();
  private readonly crowd = new CrowdModel();
  private readonly buffers = new Map<SoundId, AudioBuffer>();
  private readonly voices = new Map<number, Voice>();
  private readonly detachers: Array<() => void> = [];
  private lastCrowd = { gain: -1, cut: -1 };
  private lastFrame = 0;
  private counters = { played: 0, cancelled: 0, dropped: 0 };
  private disposed = false;

  constructor(opts: EngineOptions = {}) {
    this.opts = opts;
    this.s = { ...DEFAULT_SETTINGS, ...opts.settings };
    this.duckCfg = { ...DEFAULT_DUCK, ...opts.duck };
    this.pool = new VoicePool(opts.maxVoices ?? 24, opts.maxPerSound ?? 4);
  }

  // ── lifecycle ────────────────────────────────────────────────────────────────────

  get contextState(): 'locked' | AudioContextState {
    if (this.disposed) return 'closed';
    return this.ctx ? this.ctx.state : 'locked';
  }

  get graph(): EngineGraph | null { return this.g; }

  get settings(): AudioSettings { return { ...this.s }; }

  get stats() {
    return { ...this.counters, active: this.pool.count, ledger: this.ledger.size };
  }

  /**
   * Create/resume the AudioContext. Call from inside a user-gesture handler (iOS Safari only unlocks there).
   * Safe to call repeatedly.
   */
  unlock(): void {
    if (this.disposed) return;
    if (!this.ctx) {
      const make = this.opts.createContext ?? (() => {
        const AC = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) throw new Error('Web Audio is not available');
        return new AC({ latencyHint: 'interactive' });
      });
      try {
        this.ctx = make();
      } catch {
        return; // no Web Audio: the game stays silent rather than crashing
      }
      this.build(this.ctx);
    }
    const ctx = this.ctx;
    if (ctx.state === 'closed') return;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    // iOS: starting any buffer inside the gesture fully unlocks output.
    const blip = ctx.createBufferSource();
    blip.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    blip.connect(ctx.destination);
    blip.start(0);
  }

  /** Listen for gestures on `target` (e.g. window) to unlock, and re-resume after OS interruptions. */
  attachUnlock(target: EventTarget): () => void {
    const handler = () => { if (this.contextState !== 'running') this.unlock(); };
    for (const t of UNLOCK_EVENTS) target.addEventListener(t, handler, { passive: true });
    const detach = () => { for (const t of UNLOCK_EVENTS) target.removeEventListener(t, handler); };
    this.detachers.push(detach);
    return detach;
  }

  /** Suspend while the tab is hidden; resume when visible again (a gesture may still be needed on iOS). */
  setPageVisible(visible: boolean): void {
    if (!this.ctx || this.ctx.state === 'closed') return;
    if (visible) void this.ctx.resume().catch(() => {});
    else void this.ctx.suspend().catch(() => {});
  }

  dispose(): void {
    for (const d of this.detachers.splice(0)) d();
    this.stopAll();
    if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close().catch(() => {});
    this.disposed = true; // real contexts report 'closed' asynchronously
  }

  // ── settings ─────────────────────────────────────────────────────────────────────

  setSettings(patch: Partial<AudioSettings>): AudioSettings {
    this.s = { ...this.s, ...patch };
    this.applySettings();
    return this.settings;
  }

  private applySettings(): void {
    const g = this.g, ctx = this.ctx;
    if (!g || !ctx) return;
    const now = ctx.currentTime;
    const busDb: Record<BusId, number> = {
      sfx: this.s.sfxDb, announcer: this.s.announcerDb, crowd: this.s.crowdDb + (this.s.reducedAudio ? -6 : 0), music: this.s.musicDb,
    };
    for (const b of BUSES) g.bus[b].gain.setTargetAtTime(dbToGain(busDb[b]), now, RAMP);
    g.master.gain.setTargetAtTime(dbToGain(this.s.masterDb + (this.opts.loudnessTrimDb ?? LOUDNESS_TRIM_DB)), now, RAMP);
    g.output.gain.setTargetAtTime(this.s.muted ? 0 : 1, now, RAMP);
  }

  // ── graph ────────────────────────────────────────────────────────────────────────

  private build(ctx: AudioContext): void {
    const output = ctx.createGain();
    output.connect(ctx.destination);
    // Safety limiter, not the mixer: catches summed peaks before they clip.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    limiter.connect(output);
    const master = ctx.createGain();
    master.connect(limiter);
    const bus = {} as Record<BusId, GainNode>, duck = {} as Record<BusId, GainNode>;
    for (const b of BUSES) {
      duck[b] = ctx.createGain();
      duck[b].connect(master);
      bus[b] = ctx.createGain();
      bus[b].connect(duck[b]);
    }
    this.g = { bus, duck, master, limiter, output, crowdBed: null };
    this.applySettings();
  }

  private buffer(id: SoundId): AudioBuffer {
    let b = this.buffers.get(id);
    if (!b) {
      const ctx = this.ctx!;
      const data = renderSound(id, ctx.sampleRate);
      b = ctx.createBuffer(1, data.length, ctx.sampleRate);
      b.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
      this.buffers.set(id, b);
    }
    return b;
  }

  /** Pre-render the kit (≈ 100–200 ms of CPU) at a quiet moment, e.g. behind the chant intro. */
  warmUp(ids: readonly SoundId[]): void {
    if (this.ctx) for (const id of ids) this.buffer(id);
  }

  // ── crowd bed ────────────────────────────────────────────────────────────────────

  startCrowd(): void {
    const ctx = this.ctx, g = this.g;
    if (!ctx || !g || g.crowdBed) return;
    const data = renderCrowdBed(ctx.sampleRate, 4);
    const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(g.bus.crowd);
    source.start(ctx.currentTime);
    g.crowdBed = { source, filter, gain };
    this.lastCrowd = { gain: -1, cut: -1 };
    this.updateCrowd(this.lastFrame);
  }

  stopCrowd(): void {
    const ctx = this.ctx, bed = this.g?.crowdBed;
    if (!ctx || !bed) return;
    bed.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    bed.source.stop(ctx.currentTime + 1.5);
    this.g!.crowdBed = null;
  }

  private updateCrowd(frame: number): void {
    const ctx = this.ctx, bed = this.g?.crowdBed;
    if (!ctx || !bed) return;
    const p = crowdParams(this.crowd.intensity(frame));
    const gain = dbToGain(p.gainDb);
    if (Math.abs(gain - this.lastCrowd.gain) < 0.002 && Math.abs(p.cutoffHz - this.lastCrowd.cut) < 10) return;
    this.lastCrowd = { gain, cut: p.cutoffHz };
    bed.gain.gain.setTargetAtTime(gain, ctx.currentTime, 0.25);
    bed.filter.frequency.setTargetAtTime(p.cutoffHz, ctx.currentTime, 0.25);
  }

  // ── per-frame entry point ────────────────────────────────────────────────────────

  update(u: FrameUpdate): void {
    this.lastFrame = u.to;
    this.ledger.reconcile(
      u.events, u.from, u.to,
      (e, key) => this.playEvent(e, key, u),
      (h) => this.cancel(h),
    );
    this.ledger.prune(u.to - (this.opts.ledgerFrames ?? 120));
    this.updateCrowd(u.to);
  }

  /** New bout: frame numbers restart, so forget the ledger and any queued sounds. */
  resetBout(): void {
    this.stopAll();
    this.ledger.clear();
    this.crowd.clear();
    this.lastFrame = 0;
    this.updateCrowd(0);
  }

  private playEvent(e: SimEventLike, key: string, u: FrameUpdate): Handle | null {
    const late = u.to - e.f;
    if (late > (this.opts.maxLateFrames ?? 8)) return null;
    const planned = resolveCues(e, {
      seed: this.opts.seed ?? 1,
      reduced: this.s.reducedAudio,
      hitstopFrames: u.hitstop?.[key],
      ...(this.opts.playerPan ? { playerPan: this.opts.playerPan } : {}),
    });
    const h: Handle = { voices: [], boostKey: null, captionKey: null };
    for (const pv of planned) {
      const delaySec = Math.max(0, pv.delayFrames - late) / FPS;
      if (pv.crowdBoost) {
        this.crowd.addBoost(key, e.f, pv.crowdBoost, pv.boostFrames ?? 120);
        h.boostKey = key;
      }
      if (pv.caption) {
        this.opts.onCaption?.({ key, text: pv.caption, frame: e.f, delaySec });
        h.captionKey = key;
      }
      const v = this.startVoice(pv, delaySec, key);
      if (v) h.voices.push(v);
    }
    return h.voices.length || h.boostKey || h.captionKey ? h : null;
  }

  /** Play a kit sound directly (UI clicks, demo, chant intro). Not rollback-tracked. */
  playSound(sound: SoundId, opts: { bus?: BusId; gainDb?: number; rate?: number; pan?: number; delaySec?: number; priority?: number } = {}): boolean {
    return this.startVoice({
      sound, bus: opts.bus ?? 'sfx', priority: opts.priority ?? 50, gainDb: opts.gainDb ?? -6,
      rate: opts.rate ?? 1, pan: opts.pan ?? 0, delayFrames: 0,
    }, opts.delaySec ?? 0, `ui:${sound}`) !== null;
  }

  private startVoice(pv: PlannedVoice, delaySec: number, key: string): Voice | null {
    const ctx = this.ctx, g = this.g;
    if (!ctx || !g || ctx.state !== 'running') { this.counters.dropped++; return null; }
    const admit = this.pool.admit(pv.sound, pv.priority);
    if (!admit.ok) { this.counters.dropped++; return null; }
    if (admit.steal !== undefined) {
      const victim = this.voices.get(admit.steal);
      if (victim) this.fadeOut(victim);
    }
    const when = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this.buffer(pv.sound);
    src.playbackRate.value = pv.rate;
    const gain = ctx.createGain();
    gain.gain.value = dbToGain(pv.gainDb);
    const pan = ctx.createStereoPanner();
    pan.pan.value = pv.pan;
    src.connect(gain).connect(pan).connect(g.bus[pv.bus]);
    const v: Voice = { id: admit.id!, src, gain, pan, duckId: null, done: false };
    if (pv.bus === 'announcer') {
      v.duckId = `${key}#${v.id}`;
      this.duck.add(v.duckId, { music: this.duckCfg.music, crowd: this.duckCfg.crowd });
      this.applyDuck(when);
    }
    src.onended = () => this.finish(v);
    src.start(when);
    this.voices.set(v.id, v);
    this.counters.played++;
    return v;
  }

  private applyDuck(at: number): void {
    const g = this.g, ctx = this.ctx;
    if (!g || !ctx) return;
    for (const b of ['music', 'crowd', 'sfx'] as DuckBus[]) {
      const target = dbToGain(this.duck.targetDb(b));
      const node = g.duck[b].gain;
      const tau = target < node.value ? this.duckCfg.attackSec / 3 : this.duckCfg.releaseSec / 3;
      node.setTargetAtTime(target, Math.max(at, ctx.currentTime), tau);
    }
  }

  private finish(v: Voice): void {
    if (v.done) return;
    v.done = true;
    this.pool.release(v.id);
    this.voices.delete(v.id);
    if (v.duckId) {
      this.duck.remove(v.duckId);
      this.applyDuck(this.ctx?.currentTime ?? 0);
    }
    try { v.src.disconnect(); v.gain.disconnect(); v.pan.disconnect(); } catch { /* already gone */ }
  }

  /** Quick fade (no click) and stop; bookkeeping released immediately. */
  private fadeOut(v: Voice): void {
    const ctx = this.ctx;
    if (!ctx || v.done) return;
    const now = ctx.currentTime;
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setTargetAtTime(0, now, 0.008);
    try { v.src.stop(now + 0.05); } catch { /* not started or already stopped */ }
    this.finish(v);
  }

  private cancel(h: Handle): void {
    this.counters.cancelled++;
    for (const v of h.voices) this.fadeOut(v);
    if (h.boostKey) this.crowd.removeBoost(h.boostKey);
    if (h.captionKey) this.opts.onCaptionCancel?.(h.captionKey);
  }

  private stopAll(): void {
    for (const v of [...this.voices.values()]) this.fadeOut(v);
    this.pool.clear();
    this.duck.clear();
    if (this.g) this.applyDuck(this.ctx?.currentTime ?? 0);
  }
}
