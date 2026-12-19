import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { Dir, encodeSwipe, FLICK, ACTION } from '@thumb-war/input';
import { FixedStep } from '../../src/loop/fixedStep';
import { EventDispatcher } from '../../src/fx/dispatcher';
import { matchOver, newMatch, recordBout } from '../../src/sim/match';
import { mockSim } from '../../src/sim/mock';
import { createMockBot } from '../../src/sim/bot';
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

describe('match layer (§4.9)', () => {
  it('Bo1 ends after one decided bout', () => {
    const m = recordBout(newMatch(1), 0);
    expect(m.winner).toBe(0);
    expect(matchOver(m, 0)).toBe(true);
  });
  it('Bo3 needs two wins', () => {
    let m = recordBout(newMatch(3), 1);
    expect(matchOver(m, 1)).toBe(false);
    m = recordBout(m, 0);
    expect(matchOver(m, 0)).toBe(false);
    m = recordBout(m, 0);
    expect(m.winner).toBe(0);
    expect(m.wins).toEqual([2, 1]);
  });
  it('a Bo1 draw is a drawn match', () => {
    const m = recordBout(newMatch(1), 2);
    expect(matchOver(m, 2)).toBe(true);
    expect(m.winner).toBe(-1);
  });
  it('Bo3 always terminates within 5 bouts', () => {
    fc.assert(fc.property(fc.array(fc.constantFrom(0, 1, 2) as fc.Arbitrary<0 | 1 | 2>, { minLength: 5, maxLength: 5 }), (rs) => {
      let m = newMatch(3), over = false;
      for (const r of rs) { m = recordBout(m, r); if (matchOver(m, r)) { over = true; break; } }
      expect(over).toBe(true);
    }));
  });
});

describe('mock sim (stand-in for packages/sim)', () => {
  const run = (seed: number, p1: (f: number) => number) => {
    let s = mockSim.create({ seed });
    const bot = createMockBot(seed);
    const sums: number[] = [];
    for (let f = 0; f < BOUT_FRAMES + 200 && mockSim.view(s).result === -1; f++) {
      s = mockSim.step(s, p1(f), bot.next(mockSim.view(s)));
      if (f % 30 === 0) sums.push(mockSim.checksum(s));
    }
    return { s, sums };
  };
  it('is deterministic and every bout ends', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1e6 }), (seed) => {
      const input = (f: number) => (f % 37 === 0 ? encodeSwipe(Dir.TOWARD, (f >> 5) & 1 ? 1 : 0, f % 8) : f % 53 === 0 ? ACTION : f % 71 === 0 ? FLICK : 0);
      const a = run(seed, input), b = run(seed, input);
      expect(a.sums).toEqual(b.sums);
      expect(mockSim.view(a.s).result).not.toBe(-1);
    }), { numRuns: 20 });
  });
  it('a full lunge from rest reaches and Presses an idle opponent', () => {
    let s = mockSim.create({ seed: 1 });
    s = mockSim.step(s, encodeSwipe(Dir.TOWARD, 1, 7), 0);
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) { s = mockSim.step(s, 0, 0); seen.push(...mockSim.events(s).map((e) => e.type)); }
    expect(seen).toContain('hitPress');
  });
  it('P2 inputs are mirrored: toward moves P2 to −y', () => {
    let s = mockSim.create({ seed: 1 });
    const y0 = mockSim.view(s).thumbs[1].y;
    s = mockSim.step(s, 0, encodeSwipe(Dir.TOWARD, 0, 0));
    for (let i = 0; i < 12; i++) s = mockSim.step(s, 0, 0);
    expect(mockSim.view(s).thumbs[1].y).toBeLessThan(y0);
  });
  it('the clock ends the bout at 30 s', () => {
    let s = mockSim.create({ seed: 1 });
    for (let i = 0; i < BOUT_FRAMES; i++) s = mockSim.step(s, 0, 0);
    expect(mockSim.view(s).result).toBe(2);
    expect(mockSim.view(s).clock).toBe(0);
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
