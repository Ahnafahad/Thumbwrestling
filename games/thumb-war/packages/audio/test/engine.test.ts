import { describe, expect, it, vi } from 'vitest';
import { AudioEngine, DEFAULT_SETTINGS } from '../src/engine.ts';
import { dbToGain } from '../src/db.ts';
import type { SimEventLike } from '../src/events.ts';
import { FakeAudioContext, FakeGain, FakeParam, FakeSource, fakeFactory } from './fake-audio.ts';

const ev = (f: number, type: SimEventLike['type'], p = 0, v = 0): SimEventLike => ({ f, type, p, v });

function setup(opts: Partial<ConstructorParameters<typeof AudioEngine>[0]> = {}) {
  const ctx = new FakeAudioContext();
  const engine = new AudioEngine({ createContext: fakeFactory(ctx), seed: 1, ...opts });
  engine.unlock();
  const g = engine.graph!;
  const param = (n: AudioNode) => (n as unknown as FakeGain).gain as FakeParam;
  return { ctx, engine, g, param };
}

describe('unlock (mobile, §15.2)', () => {
  it('stays locked and silent until the first gesture', () => {
    const ctx = new FakeAudioContext();
    const engine = new AudioEngine({ createContext: fakeFactory(ctx) });
    expect(engine.contextState).toBe('locked');
    engine.update({ events: [ev(1, 'hitNudge')], from: 1, to: 1 });
    expect(ctx.voices.length).toBe(0);
  });
  it('a gesture creates the context once, resumes it and plays a silent unlock blip', () => {
    const ctx = new FakeAudioContext();
    const factory = vi.fn(fakeFactory(ctx));
    const engine = new AudioEngine({ createContext: factory });
    const target = new EventTarget();
    const detach = engine.attachUnlock(target);
    target.dispatchEvent(new Event('pointerdown'));
    target.dispatchEvent(new Event('keydown'));
    expect(factory).toHaveBeenCalledTimes(1);
    expect(engine.contextState).toBe('running');
    expect(ctx.sources.some((s) => s.buffer?.length === 1 && s.startedAt !== null)).toBe(true);
    detach();
  });
  it('re-resumes on a later gesture if the OS suspended the context', () => {
    const ctx = new FakeAudioContext();
    const engine = new AudioEngine({ createContext: fakeFactory(ctx) });
    const target = new EventTarget();
    engine.attachUnlock(target);
    target.dispatchEvent(new Event('touchend'));
    ctx.state = 'suspended';
    target.dispatchEvent(new Event('touchend'));
    expect(ctx.resumeCalls).toBe(2);
  });
  it('events from before the unlock do not burst out afterwards', () => {
    const ctx = new FakeAudioContext();
    const engine = new AudioEngine({ createContext: fakeFactory(ctx) });
    engine.update({ events: [ev(5, 'hitPress')], from: 5, to: 5 });
    engine.unlock();
    engine.update({ events: [ev(5, 'hitPress')], from: 3, to: 6 });
    expect(ctx.voices.length).toBe(0);
  });
});

describe('buses and settings', () => {
  it('applies dB settings to each bus gain', () => {
    const { engine, g, param } = setup({ settings: { musicDb: -12, sfxDb: -3 } });
    expect(param(g.bus.music).target).toBeCloseTo(dbToGain(-12), 9);
    expect(param(g.bus.sfx).target).toBeCloseTo(dbToGain(-3), 9);
    engine.setSettings({ announcerDb: -6 });
    expect(param(g.bus.announcer).target).toBeCloseTo(dbToGain(-6), 9);
    expect(engine.settings.musicDb).toBe(-12);
  });
  it('mute silences the output without losing the volume settings', () => {
    const { engine, g, param } = setup();
    engine.setSettings({ muted: true });
    expect(param(g.output).target).toBe(0);
    engine.setSettings({ muted: false });
    expect(param(g.output).target).toBe(1);
    expect(engine.settings.masterDb).toBe(DEFAULT_SETTINGS.masterDb);
  });
  it('-Infinity dB silences a bus', () => {
    const { engine, g, param } = setup();
    engine.setSettings({ crowdDb: -Infinity });
    expect(param(g.bus.crowd).target).toBe(0);
  });
  it('routes master through a limiter for headroom', () => {
    const { g } = setup();
    expect((g.limiter as unknown as { threshold: FakeParam }).threshold.value).toBeLessThanOrEqual(-1);
  });
});

describe('rollback-safe playback', () => {
  it('a re-simulated event never double-plays', () => {
    const { ctx, engine } = setup();
    engine.update({ events: [ev(10, 'hitNudge')], from: 10, to: 10 });
    engine.update({ events: [ev(10, 'hitNudge')], from: 4, to: 12 });
    expect(ctx.voices.length).toBe(1);
  });
  it('cancels a sound whose event disappeared after a rollback (fast fade, then stop)', () => {
    const { ctx, engine } = setup();
    engine.update({ events: [ev(10, 'hitNudge')], from: 10, to: 10 });
    const v = ctx.voices[0]!;
    ctx.currentTime = 0.05;
    engine.update({ events: [], from: 8, to: 12 });
    expect(v.stoppedAt).not.toBeNull();
    expect(v.stoppedAt!).toBeLessThanOrEqual(0.05 + 0.06);
    expect(engine.stats.cancelled).toBe(1);
  });
  it('retracts a caption whose event was rolled back', () => {
    const onCaption = vi.fn(), onCaptionCancel = vi.fn();
    const { engine } = setup({ onCaption, onCaptionCancel });
    engine.update({ events: [ev(40, 'beat', 1, 1)], from: 40, to: 40 });
    expect(onCaption).toHaveBeenCalledWith(expect.objectContaining({ text: 'ONE…', key: '40:beat:1' }));
    engine.update({ events: [], from: 38, to: 41 });
    expect(onCaptionCancel).toHaveBeenCalledWith('40:beat:1');
  });
  it('drops events that arrive too late to be meaningful (beyond max rollback)', () => {
    const { ctx, engine } = setup({ maxLateFrames: 8 });
    engine.update({ events: [ev(100, 'hitNudge')], from: 100, to: 120 });
    expect(ctx.voices.length).toBe(0);
  });
  it('a slightly late event plays immediately', () => {
    const { ctx, engine } = setup();
    ctx.currentTime = 2;
    engine.update({ events: [ev(100, 'hitNudge')], from: 98, to: 103 });
    expect(ctx.voices[0]!.startedAt).toBeCloseTo(2, 6);
  });
  it('resetBout forgets the ledger so a new bout replays frame numbers', () => {
    const { ctx, engine } = setup();
    engine.update({ events: [ev(10, 'hitNudge')], from: 10, to: 10 });
    engine.resetBout();
    engine.update({ events: [ev(10, 'hitNudge')], from: 10, to: 10 });
    expect(ctx.voices.length).toBe(2);
  });
});

describe('timing and variation', () => {
  it('follow-through cues wait for the hit-stop, measured from the event frame', () => {
    const { ctx, engine } = setup();
    ctx.currentTime = 1;
    engine.update({ events: [ev(200, 'parry', 0)], from: 200, to: 200 });
    const starts = ctx.voices.map((v) => v.startedAt!).sort((a, b) => a - b);
    expect(starts[0]).toBeCloseTo(1, 6);
    expect(starts[starts.length - 1]).toBeCloseTo(1 + 6 / 60, 6);
  });
  it('the sim’s own hit-stop value overrides the table', () => {
    const { ctx, engine } = setup();
    engine.update({ events: [ev(200, 'parry', 0)], from: 200, to: 200, hitstop: { '200:parry:0': 12 } });
    expect(Math.max(...ctx.voices.map((v) => v.startedAt!))).toBeCloseTo(12 / 60, 6);
  });
  it('repeated hits vary in pitch', () => {
    const { ctx, engine } = setup();
    for (let f = 1; f <= 6; f++) engine.update({ events: [ev(f * 30, 'hitNudge')], from: f * 30, to: f * 30 });
    const rates = new Set(ctx.voices.map((v) => v.playbackRate.value));
    expect(rates.size).toBe(6);
  });
  it('reduced audio drops cosmetic cues', () => {
    const { ctx, engine } = setup({ settings: { reducedAudio: true } });
    engine.update({ events: [ev(5, 'moveStart', 0, 1)], from: 5, to: 5 });
    expect(ctx.voices.length).toBe(0);
    engine.update({ events: [ev(6, 'hitPress', 0)], from: 6, to: 6 });
    expect(ctx.voices.length).toBeGreaterThan(0);
  });
});

describe('ducking (announcer over crowd and music)', () => {
  it('ducks crowd and music while an announcer voice plays, then releases', () => {
    const { ctx, engine, g, param } = setup();
    engine.update({ events: [ev(40, 'beat', 1, 1)], from: 40, to: 40 });
    expect(param(g.duck.crowd).target).toBeCloseTo(dbToGain(-9), 9);
    expect(param(g.duck.music).target).toBeCloseTo(dbToGain(-12), 9);
    expect(param(g.bus.music).target).toBeCloseTo(dbToGain(DEFAULT_SETTINGS.musicDb), 9); // slider untouched
    for (const v of ctx.voices) v.end();
    expect(param(g.duck.crowd).target).toBe(1);
    expect(param(g.duck.music).target).toBe(1);
  });
  it('a rolled-back announcer voice releases its duck', () => {
    const { engine, g, param } = setup();
    engine.update({ events: [ev(40, 'beat', 1, 1)], from: 40, to: 40 });
    engine.update({ events: [], from: 39, to: 41 });
    expect(param(g.duck.crowd).target).toBe(1);
  });
});

describe('voice limiting', () => {
  it('steals the lowest-priority voice when the pool is full', () => {
    const { ctx, engine } = setup({ maxVoices: 2 });
    engine.update({ events: [ev(1, 'whiff', 0)], from: 1, to: 1 }); // prio 35
    engine.update({ events: [ev(2, 'whiff', 1)], from: 2, to: 2 }); // prio 35
    engine.update({ events: [ev(3, 'bell', -1)], from: 3, to: 3 }); // prio 100
    const voices = ctx.voices as FakeSource[];
    expect(voices.length).toBe(3);
    expect(voices[0]!.stoppedAt).not.toBeNull();
    expect(voices[2]!.stoppedAt).toBeNull();
    expect(engine.stats.active).toBe(2);
  });
  it('drops a low-priority sound when the pool is full of important ones', () => {
    const { ctx, engine } = setup({ maxVoices: 1 });
    engine.update({ events: [ev(1, 'bell', -1)], from: 1, to: 1 });
    engine.update({ events: [ev(2, 'whiff', 0)], from: 2, to: 2 });
    expect(ctx.voices.length).toBe(1);
    expect(engine.stats.dropped).toBe(1);
  });
});

describe('crowd bed follows the clock', () => {
  it('gets louder and brighter from Opening Clash to Sudden Grip', () => {
    const { engine, g } = setup();
    engine.startCrowd();
    engine.update({ events: [], from: 60, to: 60 });
    const early = { gain: (g.crowdBed!.gain as unknown as FakeGain).gain.target, cut: (g.crowdBed!.filter as unknown as { frequency: FakeParam }).frequency.target };
    engine.update({ events: [], from: 1700, to: 1700 });
    const late = { gain: (g.crowdBed!.gain as unknown as FakeGain).gain.target, cut: (g.crowdBed!.filter as unknown as { frequency: FakeParam }).frequency.target };
    expect(late.gain).toBeGreaterThan(early.gain);
    expect(late.cut).toBeGreaterThan(early.cut);
  });
  it('a pin swells the crowd; rolling the pin back removes the swell', () => {
    const { engine, g } = setup();
    engine.startCrowd();
    const gain = () => (g.crowdBed!.gain as unknown as FakeGain).gain.target;
    engine.update({ events: [], from: 300, to: 300 });
    const before = gain();
    engine.update({ events: [ev(301, 'pinLanded', 0)], from: 301, to: 301 });
    expect(gain()).toBeGreaterThan(before);
    engine.update({ events: [], from: 299, to: 301 });
    expect(gain()).toBeCloseTo(before, 2);
  });
});

describe('lifecycle', () => {
  it('dispose closes the context and detaches gesture listeners', () => {
    const ctx = new FakeAudioContext();
    const engine = new AudioEngine({ createContext: fakeFactory(ctx) });
    const target = new EventTarget();
    engine.attachUnlock(target);
    target.dispatchEvent(new Event('pointerdown'));
    engine.dispose();
    expect(ctx.state).toBe('closed');
    expect(engine.contextState).toBe('closed');
  });
});
