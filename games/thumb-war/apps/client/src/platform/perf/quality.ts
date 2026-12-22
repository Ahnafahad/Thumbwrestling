// Applies quality to three.js: picks the boot tier before the renderer exists, then lets the
// governor change resolution and tier while the game runs. Tiers never rise above the boot tier in
// a session. A tier that proved necessary is remembered for a week, so the next visit starts smooth.

import type { Points, SpotLight, WebGLRenderer } from 'three';
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { Governor, type Quality } from './governor';
import { isTier, selectTier, TIER_SETTINGS, TIERS, type DeviceSignals, type Tier, type TierSettings } from './tiers';

export type QualityPreference = 'auto' | Tier;
const PREF_KEY = 'thumbwar.quality.pref.v1';
const LEARNED_KEY = 'thumbwar.quality.learned.v1';
const LEARNED_MS = 7 * 24 * 3600_000;
/** Below this many canvas pixels per CSS pixel the ink lines break up. */
const MIN_PIXEL_RATIO = 0.75;

const read = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const write = (k: string, v: unknown): void => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };

export function qualityPreference(): QualityPreference {
  const v = read(PREF_KEY);
  return isTier(v) ? v : 'auto';
}
/** For a future Settings row. Applies on the next load (antialiasing and crowd are fixed at boot). */
export function setQualityPreference(p: QualityPreference): void {
  write(PREF_KEY, p);
  write(LEARNED_KEY, null);
}

export function readSignals(): DeviceSignals {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const out: DeviceSignals = { coarsePointer: matchMedia('(pointer: coarse)').matches, memory: nav.deviceMemory, cores: nav.hardwareConcurrency };
  const gl = document.createElement('canvas').getContext('webgl2');
  if (gl) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    out.gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    out.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // free the probe: phones allow few contexts
  }
  return out;
}

export type BootQuality = { tier: Tier; settings: TierSettings; signals: DeviceSignals; auto: boolean };

export function bootQuality(override: Tier | null = null): BootQuality {
  const signals = readSignals();
  const pref = override ?? qualityPreference();
  let tier = pref === 'auto' ? selectTier(signals) : pref;
  if (pref === 'auto') {
    const l = read(LEARNED_KEY) as { tier?: unknown; at?: number } | null;
    if (l && isTier(l.tier) && Date.now() - (l.at ?? 0) < LEARNED_MS) tier = TIERS[Math.min(TIERS.indexOf(l.tier), TIERS.indexOf(tier))];
  }
  return { tier, settings: TIER_SETTINGS[tier], signals, auto: pref === 'auto' };
}

export type QualityTargets = {
  renderer: WebGLRenderer;
  composer: EffectComposer;
  spot: SpotLight;
  bokeh?: Points;
};

export class QualityController {
  private governor: Governor;
  private current: Quality;
  private remembered = false;
  changes: Quality[] = [];

  constructor(readonly boot: BootQuality, private t: QualityTargets, private onChange?: (q: Quality) => void) {
    this.governor = new Governor(boot.tier);
    this.current = this.governor.quality;
    this.applyPixelRatio();
  }

  private settings(t: Tier): TierSettings { return t === this.boot.tier ? this.boot.settings : TIER_SETTINGS[t]; }
  get tier(): Tier { return this.current.tier; }
  get scale(): number { return this.current.scale; }
  /** Whether the loop should render through the composer. */
  get bloom(): boolean { return this.boot.settings.bloom && this.settings(this.current.tier).bloom; }
  get limited(): boolean { return this.governor.limited; }
  get pixelRatio(): number { return this.t.renderer.getPixelRatio(); }

  frame(intervalMs: number): void {
    if (!this.boot.auto) return; // an explicit choice is respected
    const q = this.governor.sample(intervalMs);
    if (q) this.apply(q);
    if (this.governor.proven && !this.remembered) {
      this.remembered = true;
      write(LEARNED_KEY, { tier: this.governor.proven, at: Date.now() });
    }
  }

  interrupt(): void { this.governor.interrupt(); }

  downgrade(): void {
    const q = this.governor.forceDowngrade();
    if (q) this.apply(q);
  }

  apply(q: Quality): void {
    const tierChanged = q.tier !== this.current.tier;
    this.current = q;
    if (tierChanged) this.applyTier(this.settings(q.tier));
    this.applyPixelRatio();
    this.changes.push(q);
    if (this.changes.length > 50) this.changes.shift();
    this.onChange?.(q);
  }

  /** Again after a resize or a restored context: devicePixelRatio may have changed. */
  applyPixelRatio(): void {
    const { renderer, composer } = this.t;
    const cap = Math.min(devicePixelRatio, this.settings(this.current.tier).pixelRatio);
    const ratio = Math.max(Math.min(cap, MIN_PIXEL_RATIO), cap * this.current.scale);
    if (Math.abs(ratio - renderer.getPixelRatio()) < 1e-3) return;
    renderer.setPixelRatio(ratio);
    composer.setPixelRatio(ratio);
  }

  private applyTier(s: TierSettings): void {
    const { spot, bokeh, composer } = this.t;
    if (spot.shadow.mapSize.x !== s.shadowMap) {
      spot.shadow.mapSize.set(s.shadowMap, s.shadowMap);
      spot.shadow.map?.dispose();
      spot.shadow.map = null; // three builds the new size on the next render
    }
    bokeh?.geometry.setDrawRange(0, Math.min(s.bokeh, bokeh.geometry.getAttribute('position').count));
    if (!this.bloom) {
      composer.renderTarget1.dispose(); // GPU memory only; three recreates them if they are used again
      composer.renderTarget2.dispose();
    }
  }
}
