// Match layer (bible §4.9, D2) is packages/sim's: Bo1 / Bo3, drawn bouts count for nobody, Grit carries
// between bouts (once per match). The client only re-exports it.
export { createMatch as newMatch, nextBout, recordBout, MAX_BOUTS, type Format, type Match as MatchState } from '@thumb-war/sim';
