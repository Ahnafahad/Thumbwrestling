// Tiny procedural SFX with Web Audio: no audio files, no licences to track.
let ctx: AudioContext | undefined;
let muted = localStorage.getItem('muted') === '1';

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem('muted', m ? '1' : '0');
}

/** Must be called from a user gesture before the first sound (browser autoplay policy). */
export function unlockAudio() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}

export function blip(freq: number, duration = 0.08, type: OscillatorType = 'square', slide = 0) {
  if (muted || !ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + duration);
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

export const sfx = {
  collect: () => blip(880, 0.09, 'square', 440),
  hit: () => blip(160, 0.25, 'sawtooth', -100),
  start: () => blip(520, 0.12, 'triangle', 260),
  gameover: () => blip(300, 0.6, 'triangle', -220),
};
