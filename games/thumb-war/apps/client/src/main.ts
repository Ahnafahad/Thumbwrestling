// Thumb War client entry: renderer, scene, flow (load → home → match → result), fixed-step loop.
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-900.css';
import './ui/ui.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BLOOM_LAYER, VfxBloom } from './render/vfxBloom';
import { describe, isGameKey, type Emit } from '@thumb-war/input';
import { SOUND_IDS } from '@thumb-war/audio';
import { audioSettingsFrom, createAudio, hitstopFor, resumeAfterInterruption } from './audio/audio';
import { EventDispatcher } from './fx/dispatcher';
import { wireEffects } from './fx/effects';
import { Vfx } from './fx/vfx';
import { InputBinding } from './input/bind';
import { FixedStep } from './loop/fixedStep';
import { createArena } from './render/arena';
import { CameraRig } from './render/cameras';
import { Fighters } from './render/fighters';
import { PALETTE } from './render/style';
import { BOT_INFO, createBot, idleBot, sim, toSimByte, type BotBrain, type BotKind, type SimEvent, type SimState, type SimView } from './sim';
import { newMatch, nextBout, recordBout, type Format, type MatchState } from './sim/match';
import { Hud } from './ui/hud';
import { Screens } from './ui/screens';
import { loadSettings, saveSettings, type Settings } from './ui/settings';
import { createPlatform, selectQuality } from './platform';
import { exposeTestHooks, testFlag, testParam } from './testHooks';

// ---------- quality ----------
const boot = selectQuality(); // tier by device; the platform layer lowers it at runtime if needed
const quality = boot.settings;

// ---------- renderer & scene ----------
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, quality.pixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.arenaDark);
scene.fog = new THREE.Fog(PALETTE.arenaDark, 1.1, 3.4);
const world = new THREE.Group(); // mirrored as a whole in left-hand mode
scene.add(world);
const arena = createArena(quality);
world.add(arena.group);
const fighters = new Fighters();
world.add(fighters.group);
const rig = new CameraRig();
const vfx = new Vfx(rig.camera);
world.add(vfx.group);

// The frame is always drawn straight to the canvas, so every tier has the same look; the high tier
// adds a glow made from the VFX alone (render/vfxBloom.ts). The composer is kept for the platform
// layer's quality targets (pixel ratio, render-target memory) but no longer renders.
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, rig.camera));
const bloom = quality.bloom ? new VfxBloom() : null;
vfx.group.traverse((o) => { if (o instanceof THREE.Points) o.layers.enable(BLOOM_LAYER); }); // sparks glow; the hit flash is already a bright disc

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  rig.aspect = w / h;
}
resize(); // later changes arrive through the platform layer

// ---------- settings ----------
const settings: Settings = loadSettings();
function applySettings() {
  saveSettings(settings);
  audio.setSettings(audioSettingsFrom(settings));
  platform.haptics.enabled = settings.haptics;
  const mirror = settings.leftHand;
  world.scale.x = mirror ? -1 : 1;
  arena.setMirrored(mirror);
  rig.mirror = mirror;
  rig.reducedMotion = settings.reducedMotion;
  vfx.reducedMotion = settings.reducedMotion;
  hud.setMirrored(mirror && settings.camera === 'side');
  hud.setReducedMotion(settings.reducedMotion);
  if (flow === 'fight' || flow === 'paused') rig.set(settings.camera);
}

// ---------- flow ----------
type Flow = 'load' | 'menu' | 'intro' | 'fight' | 'boutEnd' | 'paused' | 'result';
let flow: Flow = 'load';
let match: MatchState = newMatch(1);
let state: SimState = sim.create({ seed: 1 });
let opponent: BotKind = 'coach';
let prevView: SimView = sim.view(state);
let curView: SimView = prevView;
let bot: BotBrain = idleBot;
let flowTimer = 0;
const stepper = new FixedStep();
const dispatcher = new EventDispatcher();
const inputLog: { frame: number; byte: number; desc: string; kind: string; screen?: string }[] = [];
const eventLog: SimEvent[] = [];
const eventTally: Record<string, number> = {}; // test hooks: event counts for the current match
const idleBot_ = testFlag('idlebot'); // test builds: an opponent that never moves
let seed = testParam('seed') ?? (Date.now() & 0xffff);

const screens = new Screens(document.querySelector('#ui')!, settings, {
  playAI: (format, opp) => startMatch(format, opp),
  settingsChanged: () => applySettings(),
  resume: () => resume(),
  quitToHome: () => goHome(),
  rematch: () => startMatch(match.format, opponent),
  uiSound: () => { audio.unlock(); audio.playSound('tick', { bus: 'sfx', gainDb: -14 }); },
});
const hud = new Hud(document.querySelector('#ui')!, () => pause());
// One audio engine for the session (packages/audio/README.md). It unlocks on the first gesture (iOS).
const audio = createAudio({
  seed,
  settings,
  onCaption: (key, text, delaySec) => { if (flow === 'fight' || flow === 'boutEnd') hud.caption(key, text, delaySec); },
  onCaptionCancel: (key) => hud.retractCaption(key),
});
const binding = new InputBinding(document.querySelector('#gesture')!, () => ({ camera: settings.camera, leftHand: settings.leftHand }), onEmit);
// The kick-out prompt names the input the player is actually using (Space on keyboard, flick on touch).
hud.setKickPrompt(!matchMedia('(pointer: coarse)').matches);
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') hud.setKickPrompt(false); }, { capture: true });
addEventListener('keydown', (e) => {
  if (isGameKey(e.code)) hud.setKickPrompt(true);
  if (e.code === 'Escape' && flow === 'fight') pause();
});
// One unlock path and one visibility path for audio and the platform: the platform's activation hook
// unlocks the engine, its lifecycle suspends/resumes it, and iOS 'interrupted' contexts are resumed.
const platform = createPlatform(
  {
    flow: () => flow,
    screen: () => screens.top,
    pause: () => pause(),
    unlockAudio: () => { audio.unlock(); watchAudio(); },
    resized: resize,
    reducedMotionChanged: (on) => {
      settings.reducedMotion = on;
      document.querySelector('#set-reducedMotion')?.setAttribute('aria-checked', String(on));
      applySettings();
    },
    recompile: () => renderer.compileAsync(scene, rig.camera),
  },
  { renderer, composer, spot: arena.spot, bokeh: arena.group.children.find((o): o is THREE.Points => o instanceof THREE.Points) },
  boot,
);
platform.lifecycle.on((e) => audio.setPageVisible(e === 'resume'));
let stopWatchingAudio: (() => void) | null = null;
function watchAudio() {
  const ctx = audio.graph?.output.context as AudioContext | undefined;
  if (!ctx || stopWatchingAudio) return;
  stopWatchingAudio = resumeAfterInterruption(ctx, () => !platform.lifecycle.suspended);
}

wireEffects(dispatcher, {
  vfx,
  rig,
  tips: () => fighters.tips,
  haptic: (name) => platform.haptics.play(name),
  callout: (e) => {
    if (e.type === 'pinLanded') hud.callout(e.player === 0 ? 'Pinned them!' : 'Pinned!');
    else if (e.type === 'beat') hud.callout(['', 'One…', 'Two…', 'Three!'][e.data ?? 0] ?? '', 700);
    else if (e.type === 'kickOut') hud.callout('Kick-out!');
    else if (e.type === 'phaseChange') { hud.callout(e.data === 1 ? 'Sweaty Palms' : 'Sudden Grip!', 1200); arena.setTension(e.data ?? 0); }
    else if (e.type === 'bell') hud.callout('Bell!');
  },
  log: (e) => { eventLog.push(e); if (eventLog.length > 200) eventLog.shift(); if (__TEST_HOOKS__) eventTally[e.type] = (eventTally[e.type] ?? 0) + 1; },
});

const emitLog: { t: number; kind: string; desc: string }[] = [];
function onEmit(e: Emit) {
  if (__TEST_HOOKS__) { emitLog.push({ t: Math.round(e.t), kind: e.kind, desc: describe(e.byte) }); if (emitLog.length > 40) emitLog.shift(); }
  rig.holdForInput();
  hud.showTrail(e.byte, settings.inputTrail);
}

function resetBout() {
  // Grit carries between the bouts of a match (§4.6.7): the match layer builds each bout.
  state = match.over ? sim.create({ seed }) : sim.fromBout(nextBout(match));
  seed = (seed + 1) & 0x7fffffff;
  prevView = curView = sim.view(state);
  dispatcher.reset();
  audio.resetBout();
  hud.resetBout();
  arena.setTension(0);
  bot = idleBot_ ? idleBot : createBot(opponent, seed * 7 + 3);
  stepper.reset();
}

function startMatch(format: Format, opp: BotKind) {
  audio.unlock();
  opponent = opp;
  hud.setOpponentName(BOT_INFO[opp].name.replace(/^The /, '').toUpperCase());
  if (__TEST_HOOKS__) for (const k of Object.keys(eventTally)) delete eventTally[k];
  match = newMatch(format);
  resetBout();
  screens.hideAll();
  hud.show(true);
  hud.update(curView, match);
  // chant intro (§9): pre-render the kit and bring the crowd up behind it
  audio.warmUp(SOUND_IDS);
  audio.startCrowd();
  if (testFlag('fast')) return beginFight();
  flow = 'intro';
  flowTimer = 0;
  rig.set('hero');
}

function beginFight() {
  flow = 'fight';
  hud.setChant(null);
  rig.set(settings.camera);
  binding.setEnabled(true);
  stepper.reset();
  hud.callout(match.format === 3 ? `Bout ${match.bouts.length + 1}` : 'Fight!', 800);
}

function pause() {
  if (flow !== 'fight') return;
  flow = 'paused';
  binding.setEnabled(false);
  screens.show('pause');
}

function resume() {
  screens.hideAll();
  flow = 'fight';
  binding.setEnabled(true);
  stepper.reset();
}

function goHome() {
  flow = 'menu';
  binding.setEnabled(false);
  hud.show(false);
  hud.setChant(null);
  audio.stopCrowd();
  hud.resetBout();
  resetBout();
  screens.show('home');
  rig.set('broadcast');
}

function endBout(result: 0 | 1 | 2) {
  flow = 'boutEnd';
  flowTimer = 0;
  binding.setEnabled(false);
  hud.callout(result === 0 ? 'You take it!' : result === 1 ? 'They take it!' : 'Draw!', 1400);
  rig.set('hero');
  match = recordBout(match, state.bout);
  hud.update(curView, match);
}

function afterBout() {
  if (match.over) {
    flow = 'result';
    hud.show(false);
    rig.set('broadcast');
    const w = match.winner;
    const score = `${match.wins[0]}–${match.wins[1]}`;
    screens.setResult(w === 0 ? 'win' : w === 1 ? 'lose' : 'draw', match.format === 3 ? `Best of 3 · ${score}` : 'Single bout');
    screens.show('result');
    return;
  }
  resetBout();
  hud.update(curView, match);
  beginFight();
}

function tick() {
  // advance() can run several ticks per animation frame: once the bout has ended, the rest are no-ops
  // (otherwise the finished bout would be recorded once per remaining tick).
  if (flow !== 'fight') return;
  const b1 = binding.queue.take();
  const b2 = bot.next(state); // packages/bots speak sim bytes already
  if (b1) {
    inputLog.push({ frame: curView.frame + 1, byte: b1, desc: describe(b1), kind: 'p1' });
    if (inputLog.length > 300) inputLog.shift();
  }
  state = sim.stepRaw(state, toSimByte(b1, state.bout, 0), b2);
  prevView = curView;
  curView = sim.view(state);
  dispatcher.dispatch(sim.events(state), curView.frame);
  // Audio reads the sim's own events; one frame per step offline (a rollback would pass the re-simulated range).
  const f = state.bout.frame;
  audio.update({ events: state.raw, from: f, to: f, hitstop: hitstopFor(state.raw, state.bout.hitstop) });
  if (curView.result !== -1) endBout(curView.result);
}

// ---------- loop ----------
const CHANT = ['One, two, three, four…', 'I declare a…', 'THUMB WAR!'];
let lastMs = performance.now();
let elapsedS = 0;
const mid = new THREE.Vector3();
renderer.setAnimationLoop((now) => {
  const ms = now - lastMs;
  lastMs = now;
  if (!platform.beginFrame(ms)) return;
  const dt = Math.min(ms, 100) / 1000; // presentation smoothing only; game time is the stepper
  elapsedS += dt;
  let alpha = 1;
  if (flow === 'fight') {
    alpha = stepper.advance(ms, tick);
  } else if (flow === 'intro') {
    flowTimer += dt;
    const i = Math.min(CHANT.length - 1, Math.floor(flowTimer / 1.0));
    hud.setChant(CHANT[i]);
    if (flowTimer >= 3) beginFight();
  } else if (flow === 'boutEnd') {
    flowTimer += dt;
    if (flowTimer >= 1.6) afterBout();
  }
  if (flow === 'fight' || flow === 'boutEnd' || flow === 'paused') hud.update(curView, match);
  fighters.update(prevView, curView, alpha, elapsedS, settings.reducedMotion);
  rig.track(fighters.midpoint(mid), !!curView.pin);
  rig.update(dt, elapsedS);
  arena.update(elapsedS, settings.reducedMotion);
  vfx.update(dt);
  renderer.render(scene, rig.camera);
  if (bloom && platform.quality.bloom) bloom.render(renderer, scene, rig.camera);
  platform.endFrame();
});

// ---------- boot ----------
hud.show(false);
applySettings();
screens.show('load');
rig.set('broadcast', true);
(async () => {
  screens.setLoad(0.2);
  try {
    await Promise.race([document.fonts.load('900 32px Inter'), new Promise((r) => setTimeout(r, 2500))]);
  } catch {
    /* system font fallback */
  }
  screens.setLoad(0.55);
  await renderer.compileAsync(scene, rig.camera);
  screens.setLoad(1);
  await new Promise((r) => setTimeout(r, 250));
  flow = 'menu';
  screens.show('home');
})();

exposeTestHooks({
  getState: () => ({
    flow,
    screen: screens.top,
    frame: curView.frame,
    clock: curView.clock,
    phase: curView.phase,
    result: curView.result,
    pin: curView.pin,
    thumbs: curView.thumbs,
    match,
    settings: { camera: settings.camera, leftHand: settings.leftHand, reducedMotion: settings.reducedMotion, format: settings.format },
    camera: rig.presetKey,
    ticks: stepper.ticks,
    droppedMs: stepper.dropped,
    inputs: inputLog.slice(-40),
    emits: emitLog.slice(),
    events: eventLog.slice(-40).map((e) => e.type),
    opponent: bot.kind,
    tally: { ...eventTally },
    bout: { winner: state.bout.winner, endReason: state.bout.endReason, bellRule: state.bout.bellRule },
    ikErrorMm: fighters.ikError.map((e) => Math.round(e * 1000)),
  }),
  renderer: () => ({ ...renderer.info.render, programs: renderer.info.programs?.length ?? 0 }),
  clearInputs: () => { inputLog.length = 0; emitLog.length = 0; },
  checksum: () => sim.checksum(state),
  audio: () => ({ state: audio.contextState, stats: audio.stats, muted: audio.settings.muted }),
  /** Output level through a test-only analyser on the engine's output node (not the speakers). */
  audioRms: () => {
    const g = audio.graph;
    if (!g) return 0;
    const w = window as unknown as { __an?: AnalyserNode };
    if (!w.__an) { w.__an = g.output.context.createAnalyser(); w.__an.fftSize = 2048; g.output.connect(w.__an); }
    const buf = new Float32Array(w.__an.fftSize);
    w.__an.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const x of buf) sum += x * x;
    return Math.sqrt(sum / buf.length);
  },
  /** Live bloom tuning (high tier only); null when the tier has no bloom. */
  bloom: (o?: { strength?: number }) => { if (bloom && o) Object.assign(bloom, o); return bloom && { strength: bloom.strength }; },
  /** A fixed spark + flash burst between the hands, for checking glow per tier. */
  vfxBurst: () => { const at = fighters.midpoint(new THREE.Vector3()); vfx.sparksAt(at, 40, 0xffd27a, 0.12, 0.08); vfx.flashAt(at, 0.9); },
  platform: platform.debug,
});
