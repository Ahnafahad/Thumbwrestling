// Demo/smoke page for @thumb-war/audio: fires every sim event type through the engine and plays a scripted bout
// in real time with a fixed-timestep accumulator. A test-only AnalyserNode taps the output (not the speakers).

import { AudioEngine, EVENT_TYPES, sliderToDb, type SimEventLike, FPS } from '../src/index.ts';
import { representativeBout } from '../src/offline-mix.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const captionEl = $('caption');
const engine = new AudioEngine({
  seed: 7,
  onCaption: (c) => setTimeout(() => { captionEl.textContent = c.text; }, c.delaySec * 1000),
  onCaptionCancel: () => { captionEl.textContent = ''; },
});
engine.attachUnlock(window);
document.addEventListener('visibilitychange', () => engine.setPageVisible(!document.hidden));

let analyser: AnalyserNode | null = null;
function ensureTap(): void {
  const g = engine.graph;
  if (analyser || !g) return;
  analyser = g.output.context.createAnalyser();
  analyser.fftSize = 2048;
  g.output.connect(analyser); // not connected onward: a measurement tap, not a second path to the speakers
}

// Manual frame clock for button presses: each click is a new frame so the ledger never dedupes them.
let manualFrame = 0;
function fire(type: SimEventLike['type'], p = 0, v = 1): void {
  manualFrame += 10;
  const e: SimEventLike = { f: manualFrame, type, p, v };
  engine.update({ events: [e], from: manualFrame, to: manualFrame });
}

$('unlock').addEventListener('click', () => { engine.unlock(); ensureTap(); engine.startCrowd(); });
for (const t of EVENT_TYPES) {
  const b = document.createElement('button');
  b.textContent = t;
  b.dataset.event = t;
  b.addEventListener('click', () => fire(t, t === 'bell' || t === 'phaseChange' ? -1 : 0, t === 'phaseChange' ? 2 : 1));
  $('events').appendChild(b);
}
$<HTMLInputElement>('vol').addEventListener('input', (e) => engine.setSettings({ masterDb: sliderToDb(+(e.target as HTMLInputElement).value) }));
$<HTMLInputElement>('mute').addEventListener('change', (e) => engine.setSettings({ muted: (e.target as HTMLInputElement).checked }));
$<HTMLInputElement>('reduced').addEventListener('change', (e) => engine.setSettings({ reducedAudio: (e.target as HTMLInputElement).checked }));

// Real-time bout playback with a fixed-timestep accumulator (bible §4.1), never a clamped dt.
let raf = 0;
function playBout(speed = 1): Promise<void> {
  cancelAnimationFrame(raf);
  engine.resetBout();
  engine.startCrowd();
  const events = representativeBout();
  const last = events[events.length - 1]!.f + 30;
  let frame = 0, acc = 0, prev = performance.now();
  return new Promise((resolve) => {
    const tick = (now: number) => {
      acc += ((now - prev) / 1000) * speed;
      prev = now;
      while (acc >= 1 / FPS && frame < last) {
        acc -= 1 / FPS;
        frame++;
        engine.update({ events: events.filter((e) => e.f === frame), from: frame, to: frame });
      }
      if (frame < last) raf = requestAnimationFrame(tick); else resolve();
    };
    raf = requestAnimationFrame(tick);
  });
}
$('bout').addEventListener('click', () => void playBout());
$('stop').addEventListener('click', () => { cancelAnimationFrame(raf); engine.resetBout(); engine.stopCrowd(); });

/** A press that a rollback replaces with a parry: the press is cancelled, the parry plays once. */
function rollbackTest(): void {
  manualFrame += 20;
  const f = manualFrame;
  engine.update({ events: [{ f, type: 'hitPress', p: 0, v: 0 }], from: f, to: f });
  engine.update({ events: [{ f: f + 1, type: 'parry', p: 1, v: 0 }], from: f - 4, to: f + 3 });
  engine.update({ events: [{ f: f + 1, type: 'parry', p: 1, v: 0 }], from: f - 2, to: f + 4 });
}
$('rollback').addEventListener('click', rollbackTest);

function rms(): number {
  if (!analyser) return 0;
  const buf = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(buf);
  let s = 0;
  for (const x of buf) s += x * x;
  return Math.sqrt(s / buf.length);
}

setInterval(() => { $('stats').textContent = `${engine.contextState}  ${JSON.stringify(engine.stats)}`; }, 250);

// Smoke-test hook (this page is a dev/test demo, never shipped).
(window as unknown as Record<string, unknown>).__AUDIO_DEMO__ = {
  engine, rms, playBout, rollbackTest,
  fireAll: () => { for (const t of EVENT_TYPES) fire(t, t === 'bell' || t === 'phaseChange' ? -1 : 0, t === 'phaseChange' ? 2 : 1); },
};
