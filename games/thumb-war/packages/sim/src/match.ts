// Match layer (bible §4.9, D2): the sim stays per-bout; a match counts bouts. Grit is once per match (§4.6.7),
// so its meter and "used" flag carry from bout to bout.

import type { StyleId } from './config.ts';
import { createBout, type Bout } from './state.ts';

export type Format = 1 | 3;

export interface BoutRecord {
  winner: number; // 0, 1, or 2 = draw
  endReason: number;
  bellRule: number;
  finish: number;
  frames: number;
}

export interface Match {
  format: Format;
  styles: [StyleId, StyleId];
  wins: [number, number];
  bouts: BoutRecord[];
  grit: [number, number];
  gritUsed: [boolean, boolean];
  over: boolean;
  /** 0, 1, or 2 = drawn match; −1 while running */
  winner: number;
}

/** Bo3 is first to 2 wins. Drawn bouts count for nobody; after this many bouts the match is decided as it stands. */
export const MAX_BOUTS: Record<Format, number> = { 1: 1, 3: 5 };

export function createMatch(format: Format, styles: [StyleId, StyleId] = ['classic', 'classic']): Match {
  return { format, styles, wins: [0, 0], bouts: [], grit: [0, 0], gritUsed: [false, false], over: false, winner: -1 };
}

export function nextBout(m: Match): Bout {
  if (m.over) throw new Error('match is over');
  return createBout({ styles: m.styles, grit: m.grit, gritUsed: m.gritUsed });
}

const winsNeeded = (f: Format): number => (f === 1 ? 1 : 2);

/** Records a finished bout and returns the updated match (pure). */
export function recordBout(m: Match, b: Bout): Match {
  if (!b.over) throw new Error('bout not finished');
  const wins: [number, number] = [m.wins[0], m.wins[1]];
  if (b.winner === 0 || b.winner === 1) wins[b.winner]++;
  const bouts = [...m.bouts, { winner: b.winner, endReason: b.endReason, bellRule: b.bellRule, finish: b.finish, frames: b.frame }];
  const need = winsNeeded(m.format);
  let winner = -1;
  if (wins[0] >= need) winner = 0;
  else if (wins[1] >= need) winner = 1;
  else if (bouts.length >= MAX_BOUTS[m.format]) winner = wins[0] > wins[1] ? 0 : wins[1] > wins[0] ? 1 : 2;
  return {
    ...m,
    wins,
    bouts,
    grit: [b.p[0].grit, b.p[1].grit],
    gritUsed: [b.p[0].gritUsed === 1, b.p[1].gritUsed === 1],
    over: winner !== -1,
    winner,
  };
}
