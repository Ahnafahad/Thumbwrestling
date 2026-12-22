/**
 * Limits against trading wins between two accounts (docs/SECURITY.md R2), and the per-account match
 * record they work from. Numbers are [DESIGN] placeholders. Pure: PlayerDO stores the record.
 */
export interface AntiFarmLimits {
  /** Paid matches two accounts can have with each other inside the window; further ones change nothing for either. */
  paidPerOpponent: number;
  windowMs: number;
}

export const ANTI_FARM: AntiFarmLimits = {
  paidPerOpponent: 5, // [DESIGN]
  windowMs: 24 * 60 * 60 * 1000, // [DESIGN]
};

/**
 * How a match ended for one player. `unconfirmed`: they uploaded, the opponent never did.
 * `withheld`: the opponent uploaded, they never did. Both are hints, not proof: either side can lie.
 */
export type MatchKind = 'verified' | 'disputed' | 'invalid' | 'unconfirmed' | 'withheld';

export interface MatchRecord {
  counts: Record<MatchKind, number>;
  /** Verified matches that paid nothing because of the repeat-opponent limit. */
  limited: number;
  /** Recent matches, oldest first: recognises repeated reports and counts repeat opponents. */
  recent: { match: string; at: number; opponent: string | null; paid: boolean }[];
}

/** Hard cap on `recent`, far above what anyone can play inside the window. */
const MAX_RECENT = 1_000;

export const emptyRecord = (): MatchRecord => ({
  counts: { verified: 0, disputed: 0, invalid: 0, unconfirmed: 0, withheld: 0 },
  limited: 0,
  recent: [],
});

export const isKnown = (r: MatchRecord, match: string): boolean => r.recent.some((e) => e.match === match);

export function overLimit(r: MatchRecord, opponent: string, at: number, limits: AntiFarmLimits): boolean {
  return r.recent.filter((e) => e.paid && e.opponent === opponent && e.at > at - limits.windowMs).length >= limits.paidPerOpponent;
}

/** The record with one more match. `keepMs` must outlast the room's payout retries, or a late repeat would count twice. */
export function addMatch(r: MatchRecord, kind: MatchKind, limited: boolean, entry: MatchRecord['recent'][number], keepMs: number): MatchRecord {
  return {
    counts: { ...r.counts, [kind]: r.counts[kind] + 1 },
    limited: r.limited + (limited ? 1 : 0),
    recent: [...r.recent.filter((e) => e.at > entry.at - keepMs), entry].slice(-MAX_RECENT),
  };
}
