// Match layer (bible §4.9): the sim is per bout; this counts bouts for Bo1 / Bo3.
export type Format = 1 | 3;
export type MatchState = { format: Format; wins: [number, number]; bout: number; draws: number; winner: -1 | 0 | 1 };

export function newMatch(format: Format): MatchState {
  return { format, wins: [0, 0], bout: 1, draws: 0, winner: -1 };
}

/** Records a bout result (0/1 winner, 2 draw) and returns the next match state. */
export function recordBout(m: MatchState, result: 0 | 1 | 2): MatchState {
  const wins: [number, number] = [m.wins[0], m.wins[1]];
  if (result !== 2) wins[result]++;
  const need = m.format === 1 ? 1 : 2;
  let winner: MatchState['winner'] = wins[0] >= need ? 0 : wins[1] >= need ? 1 : -1;
  const draws = m.draws + (result === 2 ? 1 : 0);
  // A Bo1 draw, or a Bo3 that runs 5 bouts without a decision, ends on the bout count so far.
  if (winner === -1 && (m.format === 1 || m.bout >= 5)) winner = wins[0] > wins[1] ? 0 : wins[1] > wins[0] ? 1 : -1;
  return { format: m.format, wins, bout: m.bout + 1, draws, winner };
}

export function matchOver(m: MatchState, lastResult: 0 | 1 | 2): boolean {
  return m.winner !== -1 || (m.format === 1 && lastResult === 2) || m.bout > 5;
}
