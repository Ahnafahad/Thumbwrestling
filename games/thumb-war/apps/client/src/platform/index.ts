// The platform layer's single entry point for main.ts: install/update, quality, context recovery,
// lifecycle, wake lock, haptics, assets. It observes the game through `Host` and never touches the sim.

import type { Points, SpotLight, WebGLRenderer } from 'three';
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { AssetLoader } from './assets/loader';
import type { AssetManifest } from './assets/manifest';
import { ASSETS } from './assets/manifest.gen';
import { canPlayOpus, createParsers } from './assets/parsers';
import { onUserActivation } from './mobile/audioUnlock';
import { Haptics } from './mobile/haptics';
import { Lifecycle } from './mobile/lifecycle';
import { onReducedMotionChange } from './mobile/motion';
import { lockPortrait, onViewportChange, safeAreaInsets, viewportInfo } from './mobile/viewport';
import { WakeLock } from './mobile/wakeLock';
import { Notices, type Card } from './notices';
import { ContextGuard } from './perf/contextGuard';
import { FrameStats } from './perf/frameStats';
import { bootQuality, QualityController, type BootQuality } from './perf/quality';
import { isTier } from './perf/tiers';
import { InstallPrompt, isInstalled, isIos } from './pwa/install';
import { UpdateManager, type Container } from './pwa/updates';

// Settings → Quality row (applies on the next load: antialiasing and crowd are fixed at boot).
export { qualityPreference, setQualityPreference, type QualityPreference } from './perf/quality';

export type Host = {
  /** The game flow, e.g. 'load' | 'menu' | 'intro' | 'fight' | 'paused' | 'boutEnd' | 'result'. */
  flow(): string;
  screen(): string | null;
  /** Hidden page or lost graphics: pause if a local fight is running. */
  pause(): void;
  unlockAudio(): void;
  resized(): void;
  reducedMotionChanged(reduced: boolean): void;
  /** Recompile shaders after the graphics context came back. */
  recompile(): Promise<unknown>;
};

export type Graphics = { renderer: WebGLRenderer; composer: EffectComposer; spot: SpotLight; bokeh?: Points };

const testParam = (k: string) => (__TEST_HOOKS__ ? new URLSearchParams(location.search).get(k) : null);

/** Call before creating the renderer. Test builds accept ?quality=low|medium|high, and ?low for the
    cheapest fixed settings on software GL. */
export function selectQuality(): BootQuality {
  if (testParam('low') !== null) {
    const b = bootQuality('low');
    return { ...b, settings: { ...b.settings, pixelRatio: 1 } };
  }
  const q = testParam('quality');
  return bootQuality(isTier(q) ? q : null);
}

export function createPlatform(host: Host, gfx: Graphics, boot: BootQuality) {
  const notices = new Notices();
  const lifecycle = new Lifecycle();
  const wakeLock = new WakeLock();
  const haptics = new Haptics();
  const quality = new QualityController(boot, gfx);
  const stats = __TEST_HOOKS__ ? new FrameStats() : null;
  if (stats) gfx.renderer.info.autoReset = false; // count whole frames, not the composer's last pass
  const holds = new Set<string>();
  let flow = '';
  let screenId: string | null = null;
  let audioTouched = false;

  // ---- updates and install ----
  const inMatch = (f: string) => f !== 'load' && f !== 'menu';
  const isSafe = () => !inMatch(host.flow()) && holds.size === 0;
  let updates: UpdateManager | null = null;
  const session = {
    get: () => { try { return sessionStorage.getItem('thumbwar.bootUpdate') === '1'; } catch { return true; } },
    set: (v: boolean) => { try { sessionStorage.setItem('thumbwar.bootUpdate', v ? '1' : '0'); } catch { /* storage blocked */ } },
  };
  // Test builds only register a worker with ?sw, so ordinary playtests stay independent of caches.
  // Read once: in a sandboxed iframe (no allow-same-origin) and some restricted webviews the getter
  // throws. Then the game runs without offline support instead of hanging before Home.
  const sw = __PWA__ && (!__TEST_HOOKS__ || testParam('sw') !== null) ? serviceWorkerContainer() : null;
  const wantsSw = sw !== null;
  let swStarted = false;
  const startUpdates = () => {
    if (!wantsSw || swStarted) return;
    swStarted = true;
    updates = new UpdateManager({
      container: sw as unknown as Container,
      url: new URL('sw.js', document.baseURI).href,
      isSafe,
      isBooting: () => host.flow() === 'load',
      reload: () => location.reload(),
      onState: () => refreshCard(),
      bootGuard: session,
    });
    updates.start().catch((e) => console.warn('[platform] offline play is unavailable:', e));
  };
  let store: Storage | null = null;
  try { store = localStorage; } catch { /* storage blocked */ }
  const install = new InstallPrompt({ installed: isInstalled(), ios: isIos(navigator), userAgent: navigator.userAgent, store, onChange: () => refreshCard() });

  function currentCard(): Card | null {
    if (host.screen() !== 'home' || !isSafe()) return null;
    if (updates?.state === 'ready') return { id: 'update', text: 'A new version is ready.', actions: [{ label: 'Restart', run: () => { updates?.apply(); } }] };
    const later = { label: 'Not now', quiet: true, run: () => install.snooze() };
    if (install.offer === 'prompt') return { id: 'install', text: 'Play full screen, even offline.', actions: [{ label: 'Install', run: () => void install.prompt() }, later] };
    if (install.offer === 'ios') return { id: 'install-ios', text: 'Play full screen: tap Share, then “Add to Home Screen”.', actions: [later] };
    return null;
  }
  function refreshCard(): void { notices.setCard(currentCard()); }

  // ---- graphics recovery ----
  const guard = new ContextGuard(gfx.renderer.domElement, {
    onLost: () => {
      host.pause();
      notices.setOverlay('Getting the ring ready again…');
    },
    onRestored: (losses) => {
      if (losses >= 2) quality.downgrade(); // most likely memory pressure
      quality.applyPixelRatio();
      quality.interrupt();
      host.recompile().catch((e) => console.warn('[platform] recompile failed:', e)).finally(() => { if (!guard.lost) notices.setOverlay(null); });
    },
    onGiveUp: () => notices.setOverlay('The graphics stopped. Reload to keep playing.', [{ label: 'Reload', run: () => location.reload() }]),
  });

  // ---- mobile ----
  onUserActivation(() => { audioTouched = true; host.unlockAudio(); });
  onReducedMotionChange((r) => host.reducedMotionChanged(r));
  onViewportChange(() => { quality.applyPixelRatio(); host.resized(); });
  lifecycle.on((e) => {
    quality.interrupt();
    if (e === 'suspend') {
      host.pause();
      haptics.stop();
      return;
    }
    wakeLock.refresh();
    guard.arm();
    if (audioTouched) host.unlockAudio();
    updates?.check();
  });

  // The glTF/KTX2 code loads on demand; creating the loader costs nothing.
  const createAssets = <M extends AssetManifest>(m: M) => new AssetLoader(m, createParsers(gfx.renderer), { canPlayOpus });
  const assets = createAssets(ASSETS);

  function flowChanged(from: string, to: string): void {
    wakeLock.set(to === 'intro' || to === 'fight' || to === 'boutEnd');
    if (to === 'boutEnd') install.boutFinished();
    if (from === 'load') { startUpdates(); void lockPortrait(); } // first visit: download for offline after loading
    if (!inMatch(to)) updates?.check();
    quality.interrupt();
  }

  let controlled = false;
  try { controlled = !!sw?.controller; } catch { /* restricted context */ }
  if (controlled) startUpdates(); // repeat visit: a waiting update goes in now

  return {
    quality,
    assets,
    haptics,
    lifecycle,
    safeAreaInsets,
    /** Call first in every frame. False = graphics are lost: skip the frame, simulation included. */
    beginFrame(intervalMs: number): boolean {
      const f = host.flow();
      const s = host.screen();
      if (f !== flow) { const from = flow; flow = f; flowChanged(from, f); refreshCard(); }
      if (s !== screenId) { screenId = s; refreshCard(); }
      if (guard.lost) return false;
      if (stats) { gfx.renderer.info.reset(); stats.begin(intervalMs); }
      quality.frame(intervalMs);
      return true;
    },
    endFrame(): void { stats?.end(); },
    /** Blocks updates outside matches too: matchmaking, a friend room. Returns the release function. */
    holdUpdates(reason: string): () => void {
      holds.add(reason);
      refreshCard();
      return () => { holds.delete(reason); refreshCard(); };
    },
    /** Test builds only (reached through window.__GAME__). */
    debug: __TEST_HOOKS__
      ? {
          state: () => ({
            version: __APP_VERSION__, tier: quality.tier, bootTier: boot.tier, auto: boot.auto, scale: quality.scale, pixelRatio: quality.pixelRatio,
            bloom: quality.bloom, limited: quality.limited, shadowMap: gfx.spot.shadow.mapSize.x, signals: boot.signals,
            changes: quality.changes, contextLost: guard.lost, losses: guard.losses, update: updates?.state ?? null,
            card: notices.shown, overlay: notices.blocking, wakeLock: wakeLock.held, viewport: viewportInfo(), insets: safeAreaInsets(),
          }),
          perf: () => stats!.report(),
          resetPerf: () => stats!.reset(),
          setQuality: (q: Parameters<QualityController['apply']>[0]) => quality.apply(q),
          feedIntervals: (ms: number, n: number) => { for (let i = 0; i < n; i++) quality.frame(ms); },
          checkForUpdate: () => updates?.check(true),
          loseContext: () => gfx.renderer.forceContextLoss(),
          restoreContext: () => gfx.renderer.forceContextRestore(),
          createAssets,
          gfx,
        }
      : null,
  };
}

/** navigator.serviceWorker, or null where it's missing or reading it throws (sandboxed or restricted contexts). */
export function serviceWorkerContainer(nav: Navigator = navigator): ServiceWorkerContainer | null {
  try {
    return 'serviceWorker' in nav ? nav.serviceWorker ?? null : null;
  } catch {
    return null;
  }
}
