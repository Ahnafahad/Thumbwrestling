import { CONFIG, type StyleId } from './config.ts';
import { checksum, createBout, type Bout, type BoutOptions } from './state.ts';
import { stepInPlace, type SimEvent } from './step.ts';

/** Bible §13.3: a bout can be re-simulated anywhere from these fields. */
export interface Replay {
  simVersion: number;
  seed: number;
  styles: [StyleId, StyleId];
  grit?: [number, number];
  gritUsed?: [boolean, boolean];
  inputs: [Uint8Array, Uint8Array];
}

export interface ReplayResult {
  bout: Bout;
  /** checksum every CHECK_EVERY frames (frame 30, 60, …) plus the final state */
  checksums: number[];
  final: number;
  events: number;
}

export const CHECK_EVERY = 30;

export function boutOptions(r: Replay): BoutOptions {
  return { styles: r.styles, grit: r.grit, gritUsed: r.gritUsed };
}

export function simulateReplay(r: Replay, keepEvents?: SimEvent[]): ReplayResult {
  if (r.simVersion !== CONFIG.simVersion) throw new Error(`replay simVersion ${r.simVersion} ≠ sim ${CONFIG.simVersion}`);
  const b = createBout(boutOptions(r));
  const checksums: number[] = [];
  const ev: SimEvent[] = keepEvents ?? [];
  const n = Math.max(r.inputs[0].length, r.inputs[1].length);
  for (let f = 0; f < n && !b.over; f++) {
    stepInPlace(b, r.inputs[0][f] ?? 0, r.inputs[1][f] ?? 0, ev);
    if (b.frame % CHECK_EVERY === 0) checksums.push(checksum(b));
  }
  // A replay always runs to the end of the bout: the bell guarantees it by frame 1800.
  while (!b.over) {
    stepInPlace(b, 0, 0, ev);
    if (b.frame % CHECK_EVERY === 0) checksums.push(checksum(b));
  }
  return { bout: b, checksums, final: checksum(b), events: ev.length };
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Base64 without Buffer/atob, so the same code runs in Node and every browser. */
export function toBase64(u: Uint8Array): string {
  let s = '';
  for (let i = 0; i < u.length; i += 3) {
    const a = u[i]!, b = u[i + 1] ?? 0, c = u[i + 2] ?? 0;
    const n = (a << 16) | (b << 8) | c;
    s += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]! + (i + 1 < u.length ? B64[(n >> 6) & 63]! : '=') + (i + 2 < u.length ? B64[n & 63]! : '=');
  }
  return s;
}

export function fromBase64(s: string): Uint8Array {
  const clean = s.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]!) << 18) | (B64.indexOf(clean[i + 1] ?? 'A') << 12) |
      (B64.indexOf(clean[i + 2] ?? 'A') << 6) | B64.indexOf(clean[i + 3] ?? 'A');
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

export interface ReplayJson {
  simVersion: number;
  seed: number;
  styles: [StyleId, StyleId];
  grit?: [number, number];
  gritUsed?: [boolean, boolean];
  inputs: [string, string];
}

export const replayToJson = (r: Replay): ReplayJson => ({ ...r, inputs: [toBase64(r.inputs[0]), toBase64(r.inputs[1])] });
export const replayFromJson = (j: ReplayJson): Replay => ({ ...j, inputs: [fromBase64(j.inputs[0]), fromBase64(j.inputs[1])] });
