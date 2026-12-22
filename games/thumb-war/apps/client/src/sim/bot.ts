// vs-AI opponents: the four packages/bots personalities (bible §8). A bot reads the sim state
// (through its own reaction-delayed perception) and returns a packages/sim input byte, so its
// input goes to the sim untranslated.
import { BOT_KINDS, createBot as createSimBot, type BotKind } from '@thumb-war/bots';
import type { Player } from './api';
import type { RealState } from './real';

export type { BotKind };
export { BOT_KINDS };

export type BotBrain = { readonly kind: BotKind | 'idle'; next(s: RealState): number };

export const BOT_INFO: Record<BotKind, { name: string; blurb: string; initial: string }> = {
  coach: { name: 'Coach', blurb: 'Patient and forgiving. Good for learning the moves.', initial: 'C' },
  hustler: { name: 'The Hustler', blurb: 'Feints and baits your Counters. Slow to react.', initial: 'H' },
  lightning: { name: 'Lightning', blurb: 'Reacts fast and parries Lunges. Weak to Jab pressure.', initial: 'L' },
  professor: { name: 'The Professor', blurb: 'Learns your habits. Beat them by mixing it up.', initial: 'P' },
};

export function isBotKind(v: unknown): v is BotKind {
  return typeof v === 'string' && (BOT_KINDS as readonly string[]).includes(v);
}

export function createBot(kind: BotKind, seed: number, seat: Player = 1): BotBrain {
  const b = createSimBot(kind, seat, seed);
  return { kind, next: (s) => b.input(s.bout) };
}

/** Test builds: an opponent that never moves. */
export const idleBot: BotBrain = { kind: 'idle', next: () => 0 };
