// MOCK BOT: a tiny seeded opponent so vs-AI is playable before packages/bots lands (session A).
// It plays through the same 1-byte inputs as a human, in its own frame, with a reaction delay.

import { ACTION, Dir, FLICK, encodeSwipe } from '@thumb-war/input';
import type { Player, SimView } from './api';

export type BotBrain = { next(v: SimView): number };

export function createMockBot(seed: number, me: Player = 1, reactionFrames = 16): BotBrain {
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  let cooldown = 40;
  let pending: { at: number; byte: number } | null = null;

  return {
    next(v) {
      const mine = v.thumbs[me], them = v.thumbs[(1 - me) as Player];
      if (v.result !== -1) return 0;
      if (v.pin && v.pin.pinner !== me && mine.state === 'pinned') {
        // aim for the sweet zone, but miss sometimes
        const mid = (v.pin.sweet[0] + v.pin.sweet[1]) / 2;
        if (Math.abs(v.pin.arc - mid) < 0.03 && rnd() < 0.35) return FLICK;
        return 0;
      }
      if (pending && v.frame >= pending.at) { const b = pending.byte; pending = null; return b; }
      if (pending) return 0;
      if (them.pinRing && mine.state === 'neutral') { pending = { at: v.frame + reactionFrames, byte: ACTION }; return 0; }
      if (them.state === 'startup' && them.move === 'lunge' && rnd() < 0.05) {
        pending = { at: v.frame + reactionFrames, byte: encodeSwipe(rnd() < 0.5 ? Dir.LEFT : Dir.RIGHT, 0, 4) };
        return 0;
      }
      if (--cooldown > 0 || mine.state !== 'neutral') return 0;
      cooldown = 25 + Math.floor(rnd() * 45);
      const gap = Math.abs(mine.y - them.y);
      const r = rnd();
      let byte: number;
      if (gap > 420) byte = r < 0.55 ? encodeSwipe(Dir.TOWARD, 1, Math.floor(rnd() * 8)) : encodeSwipe(Dir.TOWARD, 0, 7);
      else if (r < 0.4) byte = encodeSwipe(Dir.TOWARD, 0, Math.floor(rnd() * 8));
      else if (r < 0.6) byte = encodeSwipe(Dir.TOWARD, 1, 3);
      else if (r < 0.8) byte = encodeSwipe(rnd() < 0.5 ? Dir.LEFT : Dir.RIGHT, 0, 4);
      else byte = encodeSwipe(Dir.AWAY, 0, 3);
      return byte;
    },
  };
}
