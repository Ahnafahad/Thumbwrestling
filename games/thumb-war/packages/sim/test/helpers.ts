import { createBout, stepInPlace, type Bout, type BoutOptions, type SimEvent } from '../src/index.ts';

export type Script = Record<number, [number, number]>;

/** Runs `frames` frames (or until the bout ends) with inputs keyed by frame number (1-based). */
export function run(script: Script, frames: number, opts?: BoutOptions, setup?: (b: Bout) => void): { b: Bout; ev: SimEvent[]; trace: Bout[] } {
  const b = createBout(opts);
  setup?.(b);
  const ev: SimEvent[] = [];
  const trace: Bout[] = [];
  for (let f = 1; f <= frames && !b.over; f++) {
    const [a, c] = script[f] ?? [0, 0];
    stepInPlace(b, a, c, ev);
    trace.push({ ...b, p: [{ ...b.p[0] }, { ...b.p[1] }] });
  }
  return { b, ev, trace };
}

export const types = (ev: SimEvent[]) => ev.map((e) => `${e.f}:${e.type}:${e.p}`);
export const has = (ev: SimEvent[], type: string, p?: number) => ev.some((e) => e.type === type && (p === undefined || e.p === p));
export const first = (ev: SimEvent[], type: string, p?: number) => ev.find((e) => e.type === type && (p === undefined || e.p === p));
