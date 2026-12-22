import { createBout, createMatch, nextBout, recordBout, stepInPlace, CONFIG, type Bout, type Format, type Match, type Replay, type SimEvent, type StyleId } from '../../sim/src/index.ts';
import { createBot, type BotKind } from './bot.ts';

export interface BoutRun { bout: Bout; replay: Replay; events: SimEvent[] }

/** Plays one bout bot vs bot and records the replay (inputs per frame). */
export function playBout(kinds: [BotKind, BotKind], styles: [StyleId, StyleId], seed: number, opts: { keepEvents?: boolean; grit?: [number, number]; gritUsed?: [boolean, boolean] } = {}): BoutRun {
  const b = createBout({ styles, grit: opts.grit, gritUsed: opts.gritUsed });
  const bots = [createBot(kinds[0], 0, seed), createBot(kinds[1], 1, seed + 1)];
  const max = CONFIG.clock.bellAt;
  const in0 = new Uint8Array(max), in1 = new Uint8Array(max);
  const events: SimEvent[] = [];
  while (!b.over) {
    const f = b.frame;
    const a = bots[0]!.input(b), c = bots[1]!.input(b);
    in0[f] = a; in1[f] = c;
    stepInPlace(b, a, c, opts.keepEvents === false ? null : events);
  }
  return {
    bout: b,
    replay: { simVersion: CONFIG.simVersion, seed, styles, grit: opts.grit, gritUsed: opts.gritUsed, inputs: [in0.slice(0, b.frame), in1.slice(0, b.frame)] },
    events,
  };
}

/** Plays a whole Bo1 / Bo3 match through the match layer. */
export function playMatch(kinds: [BotKind, BotKind], styles: [StyleId, StyleId], format: Format, seed: number): { match: Match; bouts: BoutRun[] } {
  let m = createMatch(format, styles);
  const bouts: BoutRun[] = [];
  while (!m.over) {
    nextBout(m);
    const r = playBout(kinds, styles, seed + bouts.length * 7919, { grit: m.grit, gritUsed: m.gritUsed });
    bouts.push(r);
    m = recordBout(m, r.bout);
  }
  return { match: m, bouts };
}
