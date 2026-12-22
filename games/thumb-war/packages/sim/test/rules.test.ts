import { describe, expect, it } from 'vitest';
import {
  CONFIG, contactR, Dir, FLICK, GRIP_SCALE, M, Opening, Phase, S, TAP, BellRule, EndReason, STYLES, g, swipe,
  encodeInput, decodeInput, isValidInput, isqrt, checksum, createBout, step, ringLit, type Bout, type Thumb,
} from '../src/index.ts';
import { first, has, run, type Script } from './helpers.ts';

const C = CONFIG.moves;
const far = (b: Bout) => { b.p[1].x = 700; b.p[1].y = 600; }; // P2 tip out of every move's range

const LUNGE = swipe(Dir.up, true);
const JAB = swipe(Dir.up);
const states = (trace: Bout[], p: 0 | 1) => trace.map((b) => b.p[p].state);

describe('math and input encoding', () => {
  it('isqrt is floor(sqrt) for small and large integers', () => {
    for (const n of [0, 1, 2, 3, 4, 15, 16, 17, 99, 100, 722_500, 2 ** 40 + 7, 2 ** 52]) {
      const r = isqrt(n);
      expect(r * r).toBeLessThanOrEqual(n);
      expect((r + 1) * (r + 1)).toBeGreaterThan(n);
    }
  });
  it('input byte round-trips and validates (§5.2)', () => {
    for (let dir = 0; dir <= 4; dir++) for (const full of [false, true]) for (let level = 0; level < 8; level++) {
      const b = encodeInput(dir, full, level, false);
      if (dir === 0 && (full || level)) continue;
      expect(decodeInput(b)).toEqual({ dir, full, level, tap: false });
      expect(isValidInput(b)).toBe(true);
    }
    expect(isValidInput(TAP)).toBe(true);
    expect(isValidInput(FLICK)).toBe(true);
    expect(isValidInput(5)).toBe(false);
    expect(isValidInput(0x18)).toBe(false); // no dir but tier/level set
    expect(isValidInput(256)).toBe(false);
  });
  it('every config number is an integer (fixed-point only, §4.1)', () => {
    const walk = (v: unknown, path: string): void => {
      if (typeof v === 'number') expect(Number.isInteger(v), path).toBe(true);
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
    };
    walk(CONFIG, 'CONFIG');
    walk(STYLES, 'STYLES');
  });
});

describe('space model (§4.2)', () => {
  it('tips start on their own side, 500 apart, and can reach past the center line', () => {
    const b = createBout();
    expect(b.p[0].y).toBeLessThan(0);
    expect(b.p[1].y).toBeGreaterThan(0);
    expect(b.p[1].y - b.p[0].y).toBe(2 * (CONFIG.world.baseY - CONFIG.world.restReach));
    expect(CONFIG.world.reach).toBeGreaterThan(CONFIG.world.baseY); // the bible's original numbers failed this
  });
  it('P2 input is mirrored: P2 "up" moves toward P1', () => {
    const { b } = run({ 1: [0, swipe(Dir.up, false, 7)] }, 12, undefined, (b) => { b.p[0].x = -700; b.p[0].y = -600; });
    expect(b.p[1].y).toBe(250 - 220);
  });
});

describe('frame data (§4.3)', () => {
  const cases: [string, number, keyof typeof CONFIG.moves][] = [
    ['jab', JAB, 'jab'], ['lunge', LUNGE, 'lunge'], ['tuck', swipe(Dir.down), 'tuck'],
    ['retreat', swipe(Dir.down, true), 'retreat'], ['step', swipe(Dir.left), 'step'], ['flank', swipe(Dir.right, true), 'flank'],
  ];
  for (const [name, input, id] of cases) {
    it(`${name}: S/A/R frame counts on whiff`, () => {
      const d = CONFIG.moves[id];
      const { trace } = run({ 1: [input, 0] }, 80, undefined, far);
      const st = states(trace, 0);
      const count = (s: number) => st.filter((x) => x === s).length;
      expect(count(S.startup)).toBe(d.s);
      expect(count(S.active)).toBe(d.a);
      expect(count(S.recovery)).toBe(d.attack ? d.rWhiff : d.rHit);
      expect(st[d.s]).toBe(S.active); // frame s+1 is the first active frame
      const vulnerable = trace.filter((b) => b.p[0].state === S.recovery && b.p[0].vulnRecovery === 1).length;
      expect(vulnerable).toBe(d.whiffVulnerable ? d.rWhiff : 0);
    });
  }
  it('Grip costs are charged at move start', () => {
    const { trace } = run({ 1: [LUNGE, 0] }, 2, undefined, far);
    expect(trace[0]!.p[0].grip).toBe(g(100 - C.lunge.cost));
  });
  it('swipe level scales displacement linearly between min and max', () => {
    for (const level of [0, 7]) {
      const { b } = run({ 1: [swipe(Dir.left, false, level), 0] }, 20, undefined, far);
      expect(b.p[0].x).toBe(level === 0 ? -120 : -220);
    }
  });
});

describe('cancels, upgrade, buffer, fumble (§4.3, §4.8, §5.2)', () => {
  it('a swipe in startup frames 1–3 of a Jab cancels into the new move for +4 Grip', () => {
    const { ev, trace } = run({ 1: [JAB, 0], 2: [swipe(Dir.left), 0] }, 4, undefined, far);
    expect(has(ev, 'cancel', 0)).toBe(true);
    expect(trace[1]!.p[0].move).toBe(M.step);
    expect(trace[1]!.p[0].grip).toBe(g(100 - C.jab.cost - C.step.cost - CONFIG.cancel.extraCost));
  });
  it('a cancelled-into Lunge is telegraphed (+3 startup)', () => {
    // Step → Lunge is a cancel. (Jab → Lunge, same direction, is an upgrade: see the next test.)
    const { trace } = run({ 1: [swipe(Dir.left), 0], 2: [swipe(Dir.up, true), 0] }, 40, undefined, far);
    expect(trace[1]!.p[0].ms).toBe(CONFIG.moves.lunge.s + 3);
    expect(trace[1]!.p[0].telegraph).toBe(1);
  });
  it('same-direction full swipe during half startup upgrades without a telegraph', () => {
    const { ev, trace } = run({ 1: [JAB, 0], 2: [LUNGE, 0] }, 4, undefined, far);
    expect(has(ev, 'cancel')).toBe(false);
    const t = trace[1]!.p[0];
    expect(t.move).toBe(M.lunge);
    expect(t.ms).toBe(CONFIG.moves.lunge.s);
    expect(t.moveStart).toBe(1);
    expect(t.grip).toBe(g(100 - C.lunge.cost));
  });
  it('max 2 cancels in a chain; a third swipe is buffered', () => {
    const { ev, trace } = run({ 1: [JAB, 0], 2: [swipe(Dir.left), 0], 3: [swipe(Dir.right), 0], 4: [swipe(Dir.down), 0] }, 5, undefined, far);
    expect(ev.filter((e) => e.type === 'cancel').length).toBe(2);
    expect(trace[3]!.p[0].buf).not.toBe(0);
  });
  it('a buffered swipe fires on the first actionable frame, within 9 frames', () => {
    // Jab: 4+4+8 = 16 frames; a swipe at frame 10 is buffered and fires at frame 17.
    const { ev } = run({ 1: [JAB, 0], 10: [swipe(Dir.left), 0] }, 30, undefined, far);
    expect(ev.filter((e) => e.type === 'moveStart' && e.p === 0).map((e) => e.f)).toEqual([1, 17]);
    const late = run({ 1: [JAB, 0], 7: [swipe(Dir.left), 0] }, 30, undefined, far);
    expect(late.ev.filter((e) => e.type === 'moveStart' && e.p === 0).length).toBe(1); // expired after 9 frames
  });
  it('a swipe while the buffer is full is a fumble: −3 Grip and it replaces the buffer', () => {
    const { ev, trace } = run({ 1: [JAB, 0], 9: [swipe(Dir.left), 0], 10: [swipe(Dir.right), 0] }, 11, undefined, far);
    expect(has(ev, 'fumble', 0)).toBe(true);
    expect(trace[9]!.p[0].buf).toBe(swipe(Dir.right));
    expect(trace[9]!.p[0].grip).toBe(g(100 - C.jab.cost - CONFIG.buffer.fumbleCost));
  });
  it('mashing drains Grip into Slipped (60 f, first 30 vulnerable, back at 35 Grip)', () => {
    const script: Record<number, [number, number]> = {};
    for (let f = 1; f <= 200; f++) script[f] = [f % 2 ? swipe(Dir.left) : swipe(Dir.right), 0];
    const { ev, trace } = run(script, 200, undefined, far);
    const slip = first(ev, 'slip', 0)!;
    expect(slip).toBeDefined();
    const after = trace.slice(slip.f - 1);
    const run1 = after.findIndex((b) => b.p[0].state !== S.slipped);
    expect(run1).toBe(CONFIG.grip.slipFrames + 1); // entry frame + 60
    expect(after.slice(0, 31).every((b) => b.p[0].state === S.slipped && b.p[0].t <= 30)).toBe(true);
    expect(after[run1]!.p[0].grip).toBeLessThanOrEqual(g(35));
  });
});

describe('hits (§4.3)', () => {
  it('a Lunge that connects Presses: −15 Grip, target Staggered 24 f and vulnerable', () => {
    const { ev, trace } = run({ 1: [LUNGE, 0] }, 60);
    const hit = first(ev, 'hitPress', 0)!;
    expect(hit).toBeDefined();
    const t = trace[hit.f - 1]!.p[1];
    expect(t.state).toBe(S.staggered);
    expect(t.grip).toBe(g(85));
    expect(trace.filter((b) => b.p[1].state === S.staggered).length).toBe(CONFIG.hit.pressStagger + 1);
    expect(trace[hit.f - 1]!.p[0].state).toBe(S.recovery);
    expect(trace[hit.f - 1]!.p[0].dur).toBe(CONFIG.moves.lunge.rHit);
  });
  it('a Jab that connects Nudges: target pushed back 150 and −6 Grip', () => {
    const { ev, trace } = run({ 1: [0, 0] }, 12, undefined, (b) => { b.p[0].y = -50; });
    expect(ev.length).toBe(0);
    const r = run({ 1: [JAB, 0] }, 12, undefined, (b) => { b.p[0].y = -50; });
    const hit = first(r.ev, 'hitNudge', 0)!;
    expect(hit).toBeDefined();
    expect(r.trace[hit.f - 1]!.p[1].y).toBe(trace[hit.f - 1]!.p[1].y + 150);
    expect(r.trace[hit.f - 1]!.p[1].grip).toBe(g(94));
  });
  it('a Tuck in its active frames shrinks the contact radius by 40', () => {
    const b = createBout();
    expect(contactR(b.p[1])).toBe(160);
    b.p[1].state = S.active; b.p[1].move = M.tuck;
    expect(contactR(b.p[1])).toBe(120);
    b.p[1].state = S.slipped; b.p[1].move = M.none; b.p[1].slipTuck = 3;
    expect(contactR(b.p[1])).toBe(120);
    // In play: a Lunge that would Press a Slipped thumb at 140 misses it while it tucks.
    const setup = (x: Bout) => { x.p[1].state = S.slipped; x.p[1].dur = 60; x.p[1].grip = 0; x.p[1].y = -250 + 300 + 140; };
    const plain = run({ 1: [swipe(Dir.up, true, 0), 0] }, 19, undefined, setup);
    const tuck = run({ 1: [swipe(Dir.up, true, 0), 0], 14: [0, swipe(Dir.down)] }, 19, undefined, setup);
    expect(has(plain.ev, 'hitPress', 0)).toBe(true);
    expect(has(tuck.ev, 'hitPress', 0)).toBe(false);
  });
});

describe('clash and parry (§4.5)', () => {
  it('simultaneous Jabs: Even Clash, both −12 Grip, pushed back, 18 f, hit-stop 4', () => {
    const { ev, trace } = run({ 1: [JAB, JAB] }, 40);
    const c = first(ev, 'clashEven')!;
    expect(c).toBeDefined();
    const b = trace[c.f - 1]!;
    expect(b.p[0].state).toBe(S.clashed);
    expect(b.p[0].grip).toBe(b.p[1].grip);
    expect(b.p[0].grip).toBe(g(100 - C.jab.cost - CONFIG.clash.evenGrip));
    expect(b.hitstop).toBe(CONFIG.clash.evenHitstop);
  });
  it('a reactive Counter into a Lunge parries: attacker −25 Grip, Parried 30 f; defender pays only the Counter', () => {
    const { ev, trace } = run({ 1: [LUNGE, 0], 13: [0, JAB] }, 60);
    expect(first(ev, 'moveStart', 1)!.v).toBe(M.counter);
    const p = first(ev, 'parry', 1)!;
    expect(p).toBeDefined();
    const b = trace[p.f - 1]!;
    expect(b.p[0].state).toBe(S.parried);
    expect(b.p[0].grip).toBe(g(100 - C.lunge.cost - CONFIG.clash.parryGrip));
    expect(b.p[1].grip).toBe(g(100 - C.counter.cost));
    expect(b.hitstop).toBe(CONFIG.clash.parryHitstop);
  });
  it('a Counter that meets nothing whiffs: 20 f recovery and vulnerable', () => {
    const { ev, trace } = run({ 1: [LUNGE, 0], 5: [0, JAB] }, 60);
    const w = first(ev, 'whiff', 1)!;
    expect(w.v).toBe(M.counter);
    expect(trace[w.f - 1]!.p[1].vulnRecovery).toBe(1);
    expect(trace[w.f - 1]!.p[1].dur).toBe(CONFIG.moves.counter.rWhiff);
  });
  it('Sudden Grip: an Even Clash drops the lower-Grip side to 0 (both on a tie)', () => {
    const { ev, b } = run({ 1: [JAB, JAB] }, 40, undefined, (b) => { b.frame = CONFIG.clock.suddenAt; b.phase = Phase.sudden; });
    expect(has(ev, 'clashEven')).toBe(true);
    expect(has(ev, 'slip', 0)).toBe(true);
    expect(has(ev, 'slip', 1)).toBe(true);
    expect(b.p[0].state).toBe(S.slipped);
  });
});

describe('pin, kick-out, reversal, Grit (§4.6)', () => {
  // P1 Lunge hits at frame 18 → P2 Staggered to 42; P1 actionable at 33; tap at 34 lands at 40 (+8 hit-stop).
  const PIN = { 1: [LUNGE, 0], 34: [TAP, 0] } as Record<number, [number, number]>;

  it('the ring lights only when the pinner is free, the target vulnerable and within PIN_R', () => {
    const { ev } = run({ 1: [LUNGE, 0] }, 60);
    expect(first(ev, 'pinRingOn', 1)!.f).toBe(33);
    expect(first(ev, 'pinRingOff', 1)!.f).toBe(43);
  });
  it('a tap during recovery is buffered and pins on the first actionable frame', () => {
    const { ev } = run({ 1: [LUNGE, 0], 28: [TAP, 0] }, 60);
    expect(first(ev, 'moveStart', 0) && ev.filter((e) => e.type === 'moveStart' && e.p === 0).map((e) => e.f)).toEqual([1, 33]);
    expect(has(ev, 'pinLanded', 0)).toBe(true);
  });
  it('tap while the ring is lit pins after 6 f startup; 3 beats of 30 f lose the fall', () => {
    const { ev, b } = run(PIN, 200);
    const land = first(ev, 'pinLanded', 0)!;
    expect(land.f).toBe(40); // startup frames 34–39, resolves on frame 40
    expect(ev.filter((e) => e.type === 'beat').map((e) => e.f)).toEqual([40 + 8 + 30, 40 + 8 + 60, 40 + 8 + 90]);
    expect(b.over).toBe(1);
    expect(b.winner).toBe(0);
    expect(b.endReason).toBe(EndReason.fall);
    expect(b.finish).toBe(Opening.pressLunge);
  });
  it('a tap with no ring does nothing; a pin whose target recovered whiffs (24 f, vulnerable)', () => {
    const none = run({ 1: [TAP, 0] }, 10);
    expect(none.ev.length).toBe(0);
    const late = run({ 1: [LUNGE, 0], 40: [TAP, 0] }, 80);
    const w = first(late.ev, 'whiff', 0)!;
    expect(w.v).toBe(M.pin);
    expect(late.trace[w.f - 1]!.p[0].vulnRecovery).toBe(1);
  });
  it('Sudden Grip halves the beats to 15 f', () => {
    const { ev } = run(PIN, 200, undefined, (b) => { b.frame = 1500; b.phase = Phase.sudden; });
    const beats = ev.filter((e) => e.type === 'beat').map((e) => e.f);
    expect(beats[1]! - beats[0]!).toBe(15);
  });
  it('kick-out flick in the sweet zone escapes: +10 / −10 Grip, both reset 20 f', () => {
    // pinT counts from the end of hit-stop (frame 49 → pinT 1); arc center is pinT 18 = frame 66.
    const { ev, b } = run({ ...PIN, 64: [0, FLICK] }, 70, undefined, (b) => { b.p[1].grip = g(40); });
    expect(has(ev, 'kickOut', 1)).toBe(true);
    expect(b.p[0].state).toBe(S.reset);
    expect(b.p[1].state).toBe(S.reset);
  });
  it('one flick per pin: a miss followed by a perfect flick still loses', () => {
    const { ev, b } = run({ ...PIN, 50: [0, FLICK], 64: [0, FLICK] }, 300);
    expect(has(ev, 'kickOutMiss', 1)).toBe(true);
    expect(has(ev, 'kickOut')).toBe(false);
    expect(b.winner).toBe(0);
  });
  it('sweet zone grows with Grip: 8% + 22% × Grip/100', () => {
    const hitsAt = (grip: number) => {
      const ok: number[] = [];
      for (let f = 48; f < 48 + 36; f++) {
        const r = run({ ...PIN, [f]: [0, FLICK] }, f + 1, undefined, (b) => { b.p[1].grip = g(grip); });
        if (has(r.ev, 'kickOut', 1) || has(r.ev, 'reversal', 1)) ok.push(f);
      }
      return ok.length;
    };
    expect(hitsAt(10)).toBeLessThan(hitsAt(45));
    expect(hitsAt(45)).toBeGreaterThanOrEqual(5);
  });
  it('reverse pin (a): defender with > 50 Grip at the pin and a center flick swaps the pin, at beat 2', () => {
    const { ev, b } = run({ ...PIN, 65: [0, FLICK] }, 300);
    expect(has(ev, 'reversal', 1)).toBe(true);
    expect(b.winner).toBe(1);
    expect(b.finish).toBe(Opening.reversal);
    const beats = ev.filter((e) => e.type === 'beat' && e.p === 0).map((e) => e.v);
    expect(beats).toEqual([2, 3]);
  });
  it('reverse pin (a) needs > 50 Grip at the pin: otherwise the same flick is a plain kick-out', () => {
    const { ev } = run({ ...PIN, 64: [0, FLICK] }, 70, undefined, (b) => { b.p[1].grip = g(40); });
    expect(has(ev, 'reversal')).toBe(false);
  });
  it('reverse pin (b): parrying a Lunge that leaves the attacker at 0 Grip pins them at beat 2', () => {
    const { ev, b } = run({ 1: [LUNGE, 0], 13: [0, JAB] }, 300, undefined, (b) => { b.p[0].grip = g(C.lunge.cost + 20); });
    expect(has(ev, 'parry', 1)).toBe(true);
    expect(has(ev, 'reversal', 1)).toBe(true);
    expect(b.winner).toBe(1);
  });
  it('Grit: when full, the first failed kick-out grants a wide-zone second flick; once per match', () => {
    const { ev, b } = run({ ...PIN, 50: [0, FLICK], 60: [0, FLICK] }, 300, undefined, (b) => { b.p[1].grit = CONFIG.grit.max; b.p[1].gritReady = 1; });
    expect(has(ev, 'gritUsed', 1)).toBe(true);
    expect(has(ev, 'kickOut', 1)).toBe(true);
    expect(b.p[1].gritUsed).toBe(1);
    const noGrit = run({ ...PIN, 50: [0, FLICK], 60: [0, FLICK] }, 300, { gritUsed: [false, true] }, (b) => { b.p[1].grit = CONFIG.grit.max; });
    expect(has(noGrit.ev, 'gritUsed')).toBe(false);
    expect(noGrit.b.winner).toBe(0);
  });
  it('Grit fills from damage and announces gritReady', () => {
    const { ev } = run({ 1: [LUNGE, 0] }, 30, undefined, (b) => { b.p[1].grit = CONFIG.grit.max - 5; });
    expect(has(ev, 'gritReady', 1)).toBe(true);
  });
  it('only a pinner on top (higher h) lands the pin', () => {
    const { ev } = run(PIN, 60, undefined, () => {});
    expect(has(ev, 'pinLanded')).toBe(true);
    const b = createBout();
    b.p[1].state = S.staggered; b.p[1].dur = 30; b.p[1].y = b.p[0].y + 100;
    expect(ringLit(b, 0)).toBe(true);
  });
});

describe('clock and Grip economy (§4.7, §4.8)', () => {
  it('phases change at 0:15 and 0:25; the bell ends the bout at frame 1800', () => {
    const { ev, b } = run({}, 2000);
    expect(ev.filter((e) => e.type === 'phaseChange').map((e) => [e.f, e.v])).toEqual([[900, Phase.sweaty], [1500, Phase.sudden]]);
    expect(b.frame).toBe(1800);
    expect(b.endReason).toBe(EndReason.bell);
    expect(b.winner).toBe(2);
    expect(b.bellRule).toBe(BellRule.draw);
  });
  it('Grip regenerates +15/s after 30 f without spending, in the Opening Clash only', () => {
    const { trace } = run({ 1: [LUNGE, 0] }, 100, undefined, far);
    expect(trace[29]!.p[0].grip).toBe(g(100 - C.lunge.cost)); // frame 30
    expect(trace[30]!.p[0].grip).toBe(g(100 - C.lunge.cost) + 150); // frame 31 = 30 f after the spend
    const late = run({ 1: [LUNGE, 0] }, 100, undefined, (b) => { far(b); b.frame = 900; b.phase = Phase.sweaty; });
    expect(late.b.p[0].grip).toBe(g(100) - 1.5 * g(C.lunge.cost));
  });
  it('Sweaty Palms: costs ×1.5', () => {
    const { trace } = run({ 1: [JAB, 0] }, 2, undefined, (b) => { far(b); b.frame = 899; });
    expect(trace[0]!.p[0].grip).toBe(g(100) - (3 * C.jab.cost * GRIP_SCALE) / 2);
  });
  it('stall rule: 3 Retreats without crossing center → Slip Warning, −5 Grip/s until crossing', () => {
    const R = swipe(Dir.down, true, 0);
    const { ev, trace } = run({ 1: [R, 0], 30: [R, 0], 60: [R, 0] }, 120, undefined, far);
    const w = first(ev, 'stallWarning', 0)!;
    expect(w.f).toBe(60);
    const g1 = trace[100]!.p[0].grip;
    const g2 = trace[110]!.p[0].grip;
    expect(g1 - g2).toBe(10 * CONFIG.grip.stallDrainPerFrame);
  });
  it('bell: higher Grip by ≥ 3 wins; else more frames past center; else draw', () => {
    const grip = run({}, 1800, undefined, (b) => { b.p[1].grip = g(96); b.p[1].lastSpend = 1800; b.p[1].gripMax = g(96); });
    expect(grip.b.winner).toBe(0);
    expect(grip.b.bellRule).toBe(BellRule.grip);
    const center = run({}, 1800, undefined, (b) => { b.p[1].centerFrames = 5; });
    expect(center.b.winner).toBe(1);
    expect(center.b.bellRule).toBe(BellRule.center);
  });
});

describe('seat order: what P1 does in a frame never changes what P2 reads in it', () => {
  // Plays the scene as written and again with the seats swapped; `role` finds the same player in both.
  const bothSeats = (script: Script, frames: number, setup: (hero: Thumb, foe: Thumb, s: number) => void, check: (r: ReturnType<typeof run>, hero: 0 | 1, foe: 0 | 1) => void) => {
    for (const hero of [0, 1] as const) {
      const foe = (1 - hero) as 0 | 1;
      const sc: Script = hero === 0 ? script : Object.fromEntries(Object.entries(script).map(([f, [a, c]]) => [f, [c, a]]));
      check(run(sc, frames, undefined, (b) => setup(b.p[hero]!, b.p[foe]!, hero === 0 ? 1 : -1)), hero, foe);
    }
  };
  const FLANK = swipe(Dir.right, true);

  it('a Flank and a Lunge that land on the same frame each count as what they are', () => {
    bothSeats({ 1: [FLANK, LUNGE] }, 20, (h, _f, s) => { h.x = -250 * s; h.y = -50 * s; }, ({ b, ev }, hero, foe) => {
      const hits = ev.filter((e) => e.type === 'hitPress');
      expect(hits.map((e) => [e.p, e.v]).sort()).toEqual([[hero, M.flank], [foe, M.lunge]].sort());
      expect(hits[0]!.f).toBe(hits[1]!.f);
      expect([b.p[foe].opening, b.p[hero].opening]).toEqual([Opening.pressFlank, Opening.pressLunge]);
    });
  });

  // The Jabber is level with the opponent, so the late swipe is not "toward" the Flank and stays a Jab, not a Counter.
  it('a Flank and a Jab that land on the same frame: the Jab stays a Nudge', () => {
    bothSeats({ 1: [FLANK, 0], 5: [0, JAB] }, 14, (h, f, s) => { h.x = -200 * s; h.y = 0; f.y = 0; }, ({ b, ev }, hero, foe) => {
      const press = first(ev, 'hitPress')!, nudge = first(ev, 'hitNudge')!;
      expect([press.p, press.v, nudge.p, nudge.f]).toEqual([hero, M.flank, foe, press.f]);
      expect(ev.filter((e) => e.type === 'hitPress')).toHaveLength(1);
      expect([b.p[foe].opening, b.p[hero].opening]).toEqual([Opening.pressFlank, Opening.none]);
      expect(b.p[hero].state).not.toBe(S.staggered);
    });
  });

  it('a Lunge and a late Jab never trade: the swipe at the Lunge becomes a Counter', () => {
    bothSeats({ 1: [LUNGE, 0], 9: [0, JAB] }, 20, () => {}, ({ ev }) => {
      expect(has(ev, 'hitPress') || has(ev, 'hitNudge')).toBe(false);
      expect(has(ev, 'parry') || has(ev, 'clashEven')).toBe(true);
    });
  });

  const pinnedPair = (h: Thumb, f: Thumb, pinT: number) => {
    h.state = S.pinned; h.pinT = pinT; h.gripAtPin = h.grip;
    f.state = S.pinning; f.x = h.x; f.y = h.y;
  };
  const center = CONFIG.pin.arcPeriod / 2 - 1; // the flick on the next frame is dead center

  it("a pinner's input on the frame of a kick-out is ignored in both seats", () => {
    bothSeats({ 1: [FLICK, JAB] }, 1, (h, f) => { pinnedPair(h, f, center); h.gripAtPin = 0; }, ({ b, ev }, hero, foe) => {
      expect(has(ev, 'kickOut', hero)).toBe(true);
      expect(b.p[foe].buf).toBe(0);
    });
  });

  it('a pinner who taps on the frame they are reversed has not used their own flick', () => {
    bothSeats({ 1: [FLICK, FLICK] }, 1, (h, f) => pinnedPair(h, f, center), ({ b, ev }, hero, foe) => {
      expect(has(ev, 'reversal', hero)).toBe(true);
      expect(has(ev, 'kickOutMiss')).toBe(false);
      expect([b.p[foe].state, b.p[foe].flickUsed]).toEqual([S.pinned, 0]);
    });
  });

  it('a pin in startup is pulled toward where the target stood at the start of the frame', () => {
    const at: number[][] = [];
    bothSeats({ 2: [0, swipe(Dir.right)], 1: [TAP, 0] }, 6, (h, f, s) => {
      h.y = -100 * s; f.y = 60 * s;
      f.state = S.recovery; f.vulnRecovery = 1; f.t = 1; f.dur = 2; // vulnerable for one more frame, then free to Step away
    }, ({ b, ev }, hero, foe) => {
      expect(has(ev, 'moveStart', hero) && has(ev, 'moveStart', foe)).toBe(true);
      expect(b.p[foe].state).toBe(S.active);
      const s = hero === 0 ? 1 : -1;
      at.push([b.p[hero].x * s + 0, b.p[hero].y * s + 0]);
    });
    expect(at[1]).toEqual(at[0]);
  });
});

describe('purity', () => {
  it('step() does not mutate its input and is repeatable', () => {
    const b = createBout();
    const before = checksum(b);
    const r1 = step(b, LUNGE, JAB);
    const r2 = step(b, LUNGE, JAB);
    expect(checksum(b)).toBe(before);
    expect(checksum(r1.state)).toBe(checksum(r2.state));
    expect(r1.events).toEqual(r2.events);
  });
});
