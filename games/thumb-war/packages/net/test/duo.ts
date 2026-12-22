import { RollbackSession, type SessionOptions } from '../src/session.ts';
import type { FrameInput, SimLike } from '../src/simlike.ts';
import { createLossyPair, VirtualClock, type LossyPair, type NetworkConditions, type Transport } from '../src/transport.ts';

/** Two sessions on one virtual clock, ticking at 60 Hz (optionally with different clock rates). */
export interface Duo<S> {
  clock: VirtualClock;
  link: LossyPair;
  a: RollbackSession<S>;
  b: RollbackSession<S>;
  /** Run until `until` returns true or `maxMs` of virtual time passes. `hook` runs before every tick. */
  run(opts: { maxMs: number; until?: () => boolean; inputs?: (peer: 0 | 1, frame: number) => FrameInput; hook?: (now: number) => void }): void;
}

export function makeDuo<S>(
  sim: SimLike<S>,
  conditions: NetworkConditions,
  extra: Partial<SessionOptions<S>> & { rateB?: number; offsetB?: number; seed?: number; wrapA?: (t: Transport) => Transport } = {},
): Duo<S> {
  const clock = new VirtualClock();
  const link = createLossyPair(conditions, clock, extra.seed ?? 7);
  const params = { seed: extra.seed ?? 7, styleP1: 0, styleP2: 0, bout: 0 };
  const { rateB, offsetB, wrapA, ...sessionExtra } = extra;
  const a = new RollbackSession({ sim, params, localPlayer: 1, transport: wrapA ? wrapA(link.a) : link.a, clock, ...sessionExtra });
  const b = new RollbackSession({ sim, params, localPlayer: 2, transport: link.b, clock, ...sessionExtra });
  const period = [1000 / 60, (1000 / 60) * (rateB ?? 1)];
  const next = [0, offsetB ?? 0];
  return {
    clock, link, a, b,
    run({ maxMs, until, inputs, hook }) {
      while (clock.now() <= maxMs && !(until?.() ?? false)) {
        const i = next[0]! <= next[1]! ? 0 : 1;
        clock.set(next[i]!);
        hook?.(clock.now());
        const s = i === 0 ? a : b;
        s.tick(inputs ? inputs(i as 0 | 1, s.frame) : 0);
        next[i]! += period[i]!;
      }
    },
  };
}

export const bothDone = (d: { a: { status: string }; b: { status: string } }) =>
  d.a.status === 'finished' && d.b.status === 'finished';
