// Web Audio with three buses (sound / music / announcer) behind a master, volumes from Settings.
// Every sound is procedural for now (bible §7: original SFX; the local machine delivers recorded
// foley and the announcer later). Unlocks on the first user gesture (iOS, §15.2).

type Bus = 'sfx' | 'music' | 'announcer';

let ctx: AudioContext | null = null;
let master: GainNode;
const buses = {} as Record<Bus, GainNode>;
const vols: Record<Bus, number> = { sfx: 0.8, music: 0.5, announcer: 0.8 };
let noise: AudioBuffer;
let crowd: { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;

/** Linear slider 0…1 → gain with a perceptual (≈ dB) curve. */
export function sliderToGain(v: number): number {
  if (v <= 0) return 0;
  return Math.pow(10, (-40 * (1 - Math.min(1, v))) / 20);
}

export function unlockAudio(): void {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  for (const b of ['sfx', 'music', 'announcer'] as Bus[]) {
    buses[b] = ctx.createGain();
    buses[b].gain.value = sliderToGain(vols[b]);
    buses[b].connect(master);
  }
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  let s = 7;
  for (let i = 0; i < d.length; i++) d[i] = ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2147483648) - 1;
}

export function setVolumes(v: { volSfx: number; volMusic: number; volAnnouncer: number }): void {
  vols.sfx = v.volSfx;
  vols.music = v.volMusic;
  vols.announcer = v.volAnnouncer;
  if (!ctx) return;
  buses.sfx.gain.setTargetAtTime(sliderToGain(vols.sfx), ctx.currentTime, 0.02);
  buses.music.gain.setTargetAtTime(sliderToGain(vols.music), ctx.currentTime, 0.02);
  buses.announcer.gain.setTargetAtTime(sliderToGain(vols.announcer), ctx.currentTime, 0.02);
}

function noiseHit(bus: Bus, dur: number, type: BiquadFilterType, freq: number, gain: number, q = 1) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(buses[bus]);
  src.start(t, Math.random() * 0.5, dur + 0.05);
}

function tone(bus: Bus, freq: number, dur: number, gain: number, type: OscillatorType = 'sine', slideTo?: number) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(buses[bus]);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  swipe: () => noiseHit('sfx', 0.06, 'bandpass', 2400, 0.12, 0.8),
  thud: () => { tone('sfx', 140, 0.12, 0.5, 'sine', 60); noiseHit('sfx', 0.05, 'lowpass', 900, 0.3); },
  grunt: () => { tone('sfx', 190, 0.18, 0.35, 'sawtooth', 110); noiseHit('sfx', 0.1, 'lowpass', 600, 0.4); },
  crack: () => { noiseHit('sfx', 0.08, 'highpass', 2500, 0.7); tone('sfx', 900, 0.05, 0.2, 'square', 300); },
  parry: () => { tone('sfx', 1200, 0.25, 0.25, 'triangle', 1800); noiseHit('sfx', 0.12, 'highpass', 3000, 0.5); },
  slam: () => { tone('sfx', 90, 0.3, 0.7, 'sine', 40); noiseHit('sfx', 0.2, 'lowpass', 400, 0.6); },
  twang: () => tone('sfx', 220, 0.45, 0.4, 'sawtooth', 330),
  whiff: () => noiseHit('sfx', 0.12, 'bandpass', 1200, 0.18, 0.6),
  slip: () => tone('sfx', 500, 0.3, 0.25, 'sine', 180),
  ui: () => tone('sfx', 660, 0.05, 0.12, 'triangle'),
  bell: () => { for (const f of [880, 1320, 2215]) tone('sfx', f, 1.2, 0.18, 'sine'); },
  /** Announcer placeholder: a counted pitch per beat ("ONE…", "TWO…", "THREE!"). */
  count: (beat: number) => tone('announcer', 300 + beat * 120, 0.35, 0.45, 'square', 260 + beat * 120),
  callout: () => { tone('announcer', 520, 0.2, 0.3, 'square'); tone('announcer', 780, 0.3, 0.25, 'square'); },
  crowd: (swell: number) => {
    if (!crowd || !ctx) return;
    crowd.gain.gain.setTargetAtTime(0.16 + 0.3 * swell, ctx.currentTime, 0.1);
    crowd.gain.gain.setTargetAtTime(0.16, ctx.currentTime + 0.6, 0.6);
  },
};

/** Crowd bed on the music bus (filtered noise), on while a match is up. */
export function setCrowd(on: boolean): void {
  if (!ctx || ctx.state !== 'running') return;
  if (on && !crowd) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.4;
    const gain = ctx.createGain();
    gain.gain.value = 0.16;
    src.connect(filter).connect(gain).connect(buses.music);
    src.start();
    crowd = { src, gain, filter };
  } else if (!on && crowd) {
    crowd.src.stop();
    crowd = null;
  }
}

export function haptic(ms: number, enabled: boolean): void {
  if (enabled && 'vibrate' in navigator) navigator.vibrate(ms);
}
