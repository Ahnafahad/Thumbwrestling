// One batch of bot-vs-bot bouts → compact per-bout records. Runs in a worker thread or inline.
import { CONFIG, STYLE_IDS, type StyleId } from '../../../packages/sim/src/index.ts';
import { BOT_KINDS, playBout, type BotKind } from '../../../packages/bots/src/index.ts';

export interface Job { index: number; kinds: [BotKind, BotKind]; styles: [StyleId, StyleId]; seed: number }
export interface BoutStat {
  k: [number, number]; // bot kind indices
  s: [number, number]; // style indices
  w: number; // winner 0/1/2
  e: number; // end reason
  r: number; // bell rule
  fin: number; // opening code of the winning pin
  f: number; // frames
  ev: Record<string, number>;
}

/** Applies `path=value` overrides to the live CONFIG (balance experiments only; the sim reads CONFIG at call time). */
export function applyOverrides(sets: string[]): void {
  for (const s of sets) {
    const [path, raw] = s.split('=');
    if (!path || raw === undefined) throw new Error(`bad --set ${s}`);
    const keys = path.split('.');
    let o: Record<string, unknown> = CONFIG as unknown as Record<string, unknown>;
    for (const k of keys.slice(0, -1)) {
      if (!(k in o)) throw new Error(`unknown config path ${path}`);
      o = o[k] as Record<string, unknown>;
    }
    const last = keys[keys.length - 1]!;
    if (!(last in o)) throw new Error(`unknown config path ${path}`);
    o[last] = typeof o[last] === 'number' ? Number(raw) : raw;
  }
}

export function runJobs(jobs: Job[]): BoutStat[] {
  return jobs.map((j) => {
    const r = playBout(j.kinds, j.styles, j.seed);
    const ev: Record<string, number> = {};
    for (const e of r.events) {
      const key = e.type === 'moveStart' || e.type === 'whiff' ? `${e.type}:${e.v}` : `${e.type}`;
      ev[key] = (ev[key] ?? 0) + 1;
    }
    return {
      k: [BOT_KINDS.indexOf(j.kinds[0]), BOT_KINDS.indexOf(j.kinds[1])],
      s: [STYLE_IDS.indexOf(j.styles[0]), STYLE_IDS.indexOf(j.styles[1])],
      w: r.bout.winner, e: r.bout.endReason, r: r.bout.bellRule, fin: r.bout.finish, f: r.bout.frame, ev,
    };
  });
}

/** Every (bot pair × style pair) combination, both seats, round-robin until `total` bouts. */
export function makeJobs(total: number, baseSeed: number): Job[] {
  const combos: [BotKind, BotKind, StyleId, StyleId][] = [];
  for (const a of BOT_KINDS) for (const b of BOT_KINDS) for (const s1 of STYLE_IDS) for (const s2 of STYLE_IDS) combos.push([a, b, s1, s2]);
  const jobs: Job[] = [];
  for (let i = 0; i < total; i++) {
    const [a, b, s1, s2] = combos[i % combos.length]!;
    jobs.push({ index: i, kinds: [a, b], styles: [s1, s2], seed: (baseSeed + i * 2654435761) >>> 0 });
  }
  return jobs;
}
