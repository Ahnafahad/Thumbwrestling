import { describe, expect, it } from 'vitest';
import { CONFIG, isValidInput, simulateReplay, checksum, createMatch, recordBout, nextBout, stepInPlace, type Bout } from '../../sim/src/index.ts';
import { BOT_KINDS, PERSONALITIES, createBot, playBout, playMatch, type BotKind } from '../src/index.ts';

describe('bots (§8)', () => {
  it('only ever send valid input bytes', () => {
    for (const a of BOT_KINDS) for (const c of BOT_KINDS) {
      const r = playBout([a, c], ['classic', 'classic'], 5);
      for (const side of r.replay.inputs) for (const byte of side) expect(isValidInput(byte)).toBe(true);
    }
  });
  it('are deterministic per seed, and their replay re-simulates to the same result', () => {
    const a = playBout(['professor', 'hustler'], ['quickSlip', 'heavyKnuckle'], 99);
    const b = playBout(['professor', 'hustler'], ['quickSlip', 'heavyKnuckle'], 99);
    expect(checksum(a.bout)).toBe(checksum(b.bout));
    expect(simulateReplay(a.replay).final).toBe(checksum(a.bout));
  });
  it('cannot see an opponent input before its reaction delay has passed', () => {
    // Two worlds identical until frame F, where the opponent either idles or starts a Lunge. Until the Lunge can
    // touch the bot's own thumb (≥ 12 f startup), the only way to tell the worlds apart is to see the opponent:
    // the bot's inputs must be identical for its minimum reaction delay.
    const F = 120;
    for (const kind of BOT_KINDS) for (let seed = 1; seed <= 20; seed++) {
      const outs: number[][] = [];
      const own: string[][] = [];
      for (const world of [0, 1]) {
        const b = nextBout(createMatch(1));
        b.p[0].y = -500;
        const bot = createBot(kind, 1, seed);
        const out: number[] = [];
        const mine: string[] = [];
        for (let f = 1; f < F + PERSONALITIES[kind].delay[0]; f++) {
          const input = bot.input(b);
          out.push(input);
          stepInPlace(b, world === 1 && f === F ? 0x19 : 0, input);
          const t = b.p[1];
          mine.push(`${t.state},${t.x},${t.y},${t.grip},${t.h}`);
        }
        outs.push(out);
        own.push(mine);
      }
      // Compare up to (and including) the first frame the bot's OWN thumb differs: it may react from then on.
      const touched = own[0]!.findIndex((v, i) => v !== own[1]![i]);
      const upTo = touched === -1 ? outs[0]!.length : touched + 1;
      outs[0] = outs[0]!.slice(0, upTo);
      outs[1] = outs[1]!.slice(0, upTo);
      expect(outs[1], `${kind} seed ${seed}`).toEqual(outs[0]);
    }
  });
  it('Coach is the weakest archetype; Lightning parries more than Hustler', () => {
    const wins = (a: BotKind, b: BotKind) => {
      let w = 0;
      for (let s = 0; s < 120; s++) {
        const r1 = playBout([a, b], ['classic', 'classic'], s * 3 + 1);
        const r2 = playBout([b, a], ['classic', 'classic'], s * 3 + 2);
        w += (r1.bout.winner === 0 ? 1 : r1.bout.winner === 2 ? 0.5 : 0) + (r2.bout.winner === 1 ? 1 : r2.bout.winner === 2 ? 0.5 : 0);
      }
      return w / 240;
    };
    for (const k of ['hustler', 'lightning', 'professor'] as const) expect(wins('coach', k)).toBeLessThan(0.45);
    const parries = (k: BotKind) => {
      let n = 0;
      for (let s = 0; s < 100; s++) n += playBout([k, 'hustler'], ['classic', 'classic'], s).events.filter((e) => e.type === 'parry' && e.p === 0).length;
      return n;
    };
    expect(parries('lightning')).toBeGreaterThan(parries('hustler'));
  });
  it('time the kick-out flick from their own HUD and sometimes escape', () => {
    let kick = 0;
    for (let s = 0; s < 100; s++) kick += playBout(['lightning', 'lightning'], ['classic', 'classic'], s).events.filter((e) => e.type === 'kickOut' || e.type === 'reversal').length;
    expect(kick).toBeGreaterThan(10);
  });
  it('a bot never touches the opponent seat', () => {
    const b: Bout = nextBout(createMatch(1));
    const bot = createBot('professor', 1, 3);
    for (let f = 0; f < 200; f++) stepInPlace(b, 0, bot.input(b));
    expect(b.p[0].grip).toBe(b.p[0].gripMax);
  });
});

describe('match layer (§4.9, D2)', () => {
  it('Bo1: one bout decides the match', () => {
    const { match, bouts } = playMatch(['lightning', 'coach'], ['classic', 'classic'], 1, 11);
    expect(bouts.length).toBe(1);
    expect(match.over).toBe(true);
    expect(match.winner).toBe(bouts[0]!.bout.winner);
  });
  it('Bo3: first to two wins, 2–3 bouts unless bouts are drawn', () => {
    for (let s = 1; s <= 30; s++) {
      const { match } = playMatch(['hustler', 'professor'], ['classic', 'classic'], 3, s);
      expect(match.over).toBe(true);
      if (match.winner < 2) expect(match.wins[match.winner]).toBe(2);
      expect(match.bouts.length).toBeGreaterThanOrEqual(2);
      expect(match.bouts.length).toBeLessThanOrEqual(5);
    }
  });
  it('drawn bouts count for nobody; the match is decided as it stands after 5 bouts', () => {
    let m = createMatch(3);
    for (let i = 0; i < 5; i++) {
      const b = nextBout(m);
      while (!b.over) stepInPlace(b, 0, 0); // idle → bell draw
      m = recordBout(m, b);
    }
    expect(m.wins).toEqual([0, 0]);
    expect(m.over).toBe(true);
    expect(m.winner).toBe(2);
    expect(() => nextBout(m)).toThrow();
  });
  it('Grit is once per match: meter and used flag carry into the next bout', () => {
    let m = createMatch(3);
    const b = nextBout(m);
    b.p[1].grit = CONFIG.grit.max; b.p[1].gritReady = 1; b.p[1].gritUsed = 1; b.p[0].grit = 33;
    while (!b.over) stepInPlace(b, 0, 0);
    m = recordBout(m, b);
    const next = nextBout(m);
    expect(next.p[0].grit).toBe(33);
    expect(next.p[1].gritUsed).toBe(1);
    expect(next.p[1].gritReady).toBe(0);
  });
});
