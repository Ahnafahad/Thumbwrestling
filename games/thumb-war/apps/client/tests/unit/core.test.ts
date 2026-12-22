import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { Dir, encodeSwipe, FLICK, ACTION, isValidByte } from '@thumb-war/input';
import { FixedStep } from '../../src/loop/fixedStep';
import { EventDispatcher } from '../../src/fx/dispatcher';
import { CONFIG, FLICK as SIM_FLICK, S, TAP as SIM_TAP, createBout, decodeInput, isValidInput } from '@thumb-war/sim';
import { MAX_BOUTS, newMatch, nextBout, recordBout } from '../../src/sim/match';
import { mapEvents, realSim as sim, toSimByte } from '../../src/sim/real';
import { audioSettingsFrom, hitstopFor, resumeAfterInterruption } from '../../src/audio/audio';
import { DEFAULT_SETTINGS as AUDIO_DEFAULTS } from '@thumb-war/audio';
import { BOT_KINDS, createBot, type BotKind } from '../../src/sim/bot';
import { BOUT_FRAMES, type SimEvent } from '../../src/sim/api';
import { defaults, sanitize } from '../../src/ui/settings';

describe('fixed-timestep accumulator (§4.1)', () => {
  it('runs exactly 60 ticks per second of wall time, whatever the frame pacing', () => {
    fc.assert(fc.property(fc.array(fc.double({ min: 1, max: 60, noNaN: true }), { minLength: 1, maxLength: 400 }), (frames) => {
      const fs = new FixedStep();
      let ticks = 0, total = 0;
      for (const ms of frames) { const a = fs.advance(ms, () => ticks++); total += ms; expect(a).toBeGreaterThanOrEqual(0); expect(a).toBeLessThan(1); }
      expect(Math.abs(ticks - total / (1000 / 60))).toBeLessThanOrEqual(1);
      expect(fs.dropped).toBe(0);
    }));
  });
  it('a 33 ms frame runs two ticks: game time is not clamped', () => {
    const fs = new FixedStep();
    let n = 0;
    fs.advance(34, () => n++);
    expect(n).toBe(2);
  });
  it('only a long stall (hidden tab) drops time, and reports it', () => {
    const fs = new FixedStep();
    let n = 0;
    fs.advance(5000, () => n++);
    expect(n).toBe(15);
    expect(fs.dropped).toBeCloseTo(4750);
  });
});

describe('event dispatcher dedupe (§4.10)', () => {
  const ev = (type: SimEvent['type'], frame: number, player: 0 | 1 = 0): SimEvent => ({ type, frame, player });
  it('fires once per (frame, type, player) even when rollback re-emits', () => {
    const d = new EventDispatcher();
    const got: string[] = [];
    d.on('*', (e) => got.push(`${e.frame}${e.type}${e.player}`));
    d.dispatch([ev('hitPress', 10), ev('hitPress', 10, 1)], 10);
    d.dispatch([ev('hitPress', 10)], 12); // re-simulated
    d.dispatch([ev('hitPress', 11)], 12);
    expect(got).toEqual(['10hitPress0', '10hitPress1', '11hitPress0']);
  });
  it('typed handlers only see their type; reset clears memory for a new bout', () => {
    const d = new EventDispatcher();
    let n = 0;
    d.on('beat', () => n++);
    d.dispatch([ev('beat', 5), ev('pinLanded', 5)], 5);
    d.reset();
    d.dispatch([ev('beat', 5)], 5);
    expect(n).toBe(2);
  });
  it('property: replaying any event list twice never double-fires', () => {
    fc.assert(fc.property(fc.array(fc.record({ type: fc.constantFrom('beat', 'parry', 'slip') as fc.Arbitrary<SimEvent['type']>, frame: fc.integer({ min: 0, max: 100 }), player: fc.constantFrom(0, 1) as fc.Arbitrary<0 | 1> })), (events) => {
      const d = new EventDispatcher();
      let n = 0;
      d.on('*', () => n++);
      d.dispatch(events, 100);
      d.dispatch(events, 100);
      expect(n).toBe(new Set(events.map((e) => `${e.frame}:${e.type}:${e.player}`)).size);
    }));
  });
});

describe('packages/sim adapter (src/sim/real.ts)', () => {
  const bout = () => createBout();
  it('converts every valid input byte to the equivalent sim byte', () => {
    fc.assert(fc.property(fc.constantFrom(1, 2, 3, 4) as fc.Arbitrary<1 | 2 | 3 | 4>, fc.constantFrom(0, 1) as fc.Arbitrary<0 | 1>, fc.integer({ min: 0, max: 7 }), (dir, tier, level) => {
      const sb = toSimByte(encodeSwipe(dir, tier, level), bout(), 0);
      expect(decodeInput(sb)).toEqual({ dir, full: tier === 1, level, tap: false });
      expect(isValidInput(sb)).toBe(true);
    }));
    expect(toSimByte(0, bout(), 0)).toBe(0);
    expect(toSimByte(ACTION, bout(), 0)).toBe(SIM_TAP);
  });
  it('drops a FLICK outside a pin, and turns ACTION / FLICK into the kick-out flick while pinned', () => {
    const b = bout();
    expect(toSimByte(FLICK, b, 0)).toBe(0);
    b.p[0].state = S.pinned;
    expect(toSimByte(FLICK, b, 0)).toBe(SIM_FLICK);
    expect(toSimByte(ACTION, b, 0)).toBe(SIM_FLICK);
    expect(toSimByte(ACTION, b, 1)).toBe(SIM_TAP);
  });
  it('invalid input bytes are no input', () => {
    for (let x = 0; x < 256; x++) if (!isValidByte(x)) expect(toSimByte(x, bout(), 0)).toBe(0);
  });

  const run = (seed: number, kind: BotKind, p1: (f: number) => number) => {
    let s = sim.create({ seed });
    const bot = createBot(kind, seed);
    const sums: number[] = [];
    for (let f = 0; f < BOUT_FRAMES + 10 && sim.view(s).result === -1; f++) {
      s = sim.stepRaw(s, toSimByte(p1(f), s.bout, 0), bot.next(s));
      if (f % 30 === 0) sums.push(sim.checksum(s));
    }
    return { s, sums };
  };
  it('bouts vs every bot are deterministic and end by the bell', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1e6 }), fc.constantFrom(...BOT_KINDS), (seed, kind) => {
      const input = (f: number) => (f % 37 === 0 ? encodeSwipe(Dir.TOWARD, (f >> 5) & 1 ? 1 : 0, f % 8) : f % 53 === 0 ? ACTION : f % 71 === 0 ? FLICK : 0);
      const a = run(seed, kind, input), b = run(seed, kind, input);
      expect(a.sums).toEqual(b.sums);
      expect(sim.view(a.s).result).not.toBe(-1);
      expect(sim.view(a.s).frame).toBeLessThanOrEqual(BOUT_FRAMES);
    }), { numRuns: 12 });
  });
  it('view mirrors the sim: positions, Grip points, clock, phase', () => {
    const s = sim.create({ seed: 1 });
    const v = sim.view(s);
    expect(v.thumbs[0].y).toBeLessThan(0);
    expect(v.thumbs[1].y).toBeGreaterThan(0);
    expect(v.thumbs[0].grip).toBe(CONFIG.grip.start);
    expect(v.clock).toBe(CONFIG.clock.bellAt);
    expect(v.phase).toBe('opening');
    expect(v.result).toBe(-1);
  });
  it('a full lunge into an idle opponent is a Press, located at the contact', () => {
    let s = sim.create({ seed: 1 });
    // close in first: the sim's rest gap is wider than a single Lunge from rest
    const seen: SimEvent[] = [];
    for (let i = 0; i < 300 && !seen.some((e) => e.type === 'hitPress'); i++) {
      const v = sim.view(s);
      const gap = v.thumbs[1].y - v.thumbs[0].y;
      const byte = v.thumbs[0].state === 'neutral' ? (gap > 560 ? encodeSwipe(Dir.TOWARD, 0, 7) : encodeSwipe(Dir.TOWARD, 1, 7)) : 0;
      s = sim.step(s, byte, 0);
      seen.push(...sim.events(s));
    }
    const press = seen.find((e) => e.type === 'hitPress');
    expect(press?.player).toBe(0);
    expect(press?.x).toBeTypeOf('number');
  });
  it('P2 inputs are mirrored: toward moves P2 to −y', () => {
    let s = sim.create({ seed: 1 });
    const y0 = sim.view(s).thumbs[1].y;
    s = sim.step(s, 0, encodeSwipe(Dir.TOWARD, 0, 0));
    for (let i = 0; i < 12; i++) s = sim.step(s, 0, 0);
    expect(sim.view(s).thumbs[1].y).toBeLessThan(y0);
  });
  it('the bell ends an idle bout at 30 s as a draw', () => {
    let s = sim.create({ seed: 1 });
    for (let i = 0; i < BOUT_FRAMES; i++) s = sim.step(s, 0, 0);
    expect(sim.view(s).result).toBe(2);
    expect(sim.view(s).clock).toBe(0);
    expect(sim.events(s).map((e) => e.type)).toContain('bell');
  });
  it('the HUD arc agrees with the sim: a flick shown inside the sweet zone kicks out', () => {
    // Build a pinned state directly (P1 pinned by P2) and flick at every arc phase.
    for (let phase = 0; phase < CONFIG.pin.arcPeriod; phase++) {
      const b = createBout();
      b.p[0].state = S.pinned; b.p[1].state = S.pinning; b.p[0].pinT = phase; b.p[0].gripAtPin = 0;
      const s0 = sim.fromBout(b);
      const pv = sim.view(s0).pin!;
      expect(pv.pinner).toBe(1);
      const inZone = pv.arc >= pv.sweet[0] && pv.arc <= pv.sweet[1];
      const s1 = sim.step(s0, ACTION, 0);
      const types = sim.events(s1).map((e) => e.type);
      expect(types.includes('kickOut'), `phase ${phase} arc ${pv.arc}`).toBe(inZone);
    }
  });
  it('beat events name the pinner; one Even Clash event per clash', () => {
    const raw = [{ f: 5, type: 'beat' as const, p: 0, v: 1 }, { f: 6, type: 'clashEven' as const, p: 0, v: 0 }, { f: 6, type: 'clashEven' as const, p: 1, v: 0 }, { f: 7, type: 'phaseChange' as const, p: -1, v: 1 }];
    const out = mapEvents(raw, createBout());
    expect(out.map((e) => [e.type, e.player])).toEqual([['beat', 1], ['clashEven', 0], ['phaseChange', 0]]);
    expect(out[2]!.data).toBe(1);
  });
});

describe('match layer (packages/sim, §4.9)', () => {
  it('a vs-AI Bo3 plays to completion with Grit carried between bouts', () => {
    let m = newMatch(3);
    let seed = 9;
    while (!m.over) {
      let s = sim.fromBout(nextBout(m));
      const me = createBot('hustler', seed, 0), them = createBot('lightning', seed + 1);
      while (s.bout.over === 0) s = sim.stepRaw(s, me.next(s), them.next(s));
      m = recordBout(m, s.bout);
      expect(m.grit).toEqual([s.bout.p[0].grit, s.bout.p[1].grit]);
      seed++;
    }
    expect([0, 1, 2]).toContain(m.winner);
    expect(m.bouts.length).toBeLessThanOrEqual(MAX_BOUTS[3]);
  });
});

describe('audio wiring (src/audio/audio.ts)', () => {
  it('maps the settings sliders onto the engine buses; 0 is silence; mute passes through', () => {
    const a = audioSettingsFrom({ volSfx: 1, volMusic: 1, volAnnouncer: 0, muted: true });
    expect(a.sfxDb).toBe(0);
    expect(a.announcerDb).toBe(-Infinity);
    expect(a.musicDb).toBe(AUDIO_DEFAULTS.musicDb);
    expect(a.crowdDb).toBe(AUDIO_DEFAULTS.crowdDb); // the crowd follows "Music & crowd"
    expect(a.muted).toBe(true);
    expect(audioSettingsFrom({ volSfx: 0.5, volMusic: 0, volAnnouncer: 1, muted: false }).crowdDb).toBe(-Infinity);
  });
  it('resumes an iOS-interrupted or suspended context only while the page is visible', () => {
    let state = 'running', resumes = 0, visible = true;
    let fire: () => void = () => {};
    const ctx = {
      get state() { return state; },
      resume: () => { resumes++; return Promise.resolve(); },
      addEventListener: (_: string, f: () => void) => { fire = f; },
      removeEventListener: () => {},
    };
    resumeAfterInterruption(ctx as never, () => visible);
    state = 'interrupted'; fire();
    state = 'suspended'; fire();
    expect(resumes).toBe(2);
    visible = false; fire();
    state = 'running'; visible = true; fire();
    expect(resumes).toBe(2);
  });
  it('passes the sim hit-stop keyed like the engine ledger, only when there is one', () => {
    const ev = [{ f: 10, type: 'parry' as const, p: 1, v: 0 }];
    expect(hitstopFor(ev, 0)).toBeUndefined();
    expect(hitstopFor(ev, CONFIG.clash.parryHitstop)).toEqual({ '10:parry:1': CONFIG.clash.parryHitstop });
  });
  it('a real parry step reports the sim hit-stop with its events', () => {
    // any bout where a step emits an event and sets hitstop: play bot vs bot until one happens
    let s = sim.create({ seed: 3 });
    const a = createBot('lightning', 3, 0), b = createBot('hustler', 4);
    let found: Record<string, number> | undefined;
    while (s.bout.over === 0 && !found) {
      s = sim.stepRaw(s, a.next(s), b.next(s));
      found = hitstopFor(s.raw, s.bout.hitstop);
    }
    expect(found).toBeDefined();
    expect(Object.values(found!)[0]).toBeGreaterThan(0);
  });
});

describe('settings', () => {
  it('defaults: Side Profile camera (D7), Bo1, right hand', () => {
    expect(defaults()).toMatchObject({ camera: 'side', format: 1, leftHand: false });
  });
  it('rejects malformed stored values', () => {
    const s = sanitize({ camera: 'top', format: 2, volSfx: 7, leftHand: 'yes', reducedMotion: true }, defaults());
    expect(s.camera).toBe('side');
    expect(s.format).toBe(1);
    expect(s.volSfx).toBe(1);
    expect(s.leftHand).toBe(false);
    expect(s.reducedMotion).toBe(true);
  });
});

describe('restricted contexts', () => {
  it('serviceWorkerContainer returns null when reading navigator.serviceWorker throws (sandboxed iframe)', async () => {
    const { serviceWorkerContainer } = await import('../../src/platform/index');
    const sandboxed = Object.defineProperty({}, 'serviceWorker', { enumerable: true, get() { throw new DOMException("Service worker is disabled because the context is sandboxed and lacks the 'allow-same-origin' flag.", 'SecurityError'); } });
    expect(serviceWorkerContainer(sandboxed as Navigator)).toBeNull();
    expect(serviceWorkerContainer({} as Navigator)).toBeNull();
    const c = { controller: null };
    expect(serviceWorkerContainer({ serviceWorker: c } as unknown as Navigator)).toBe(c);
  });
});
