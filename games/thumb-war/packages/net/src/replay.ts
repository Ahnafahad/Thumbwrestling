import type { BoutWinner, SimLike } from './simlike.ts';

/**
 * Match replay (bible §13.3 + §4.9 `format`). Binary, little-endian:
 *
 *   "TWR1" | u8 format (1|3) | u8 boutCount | u8 styleP1 | u8 styleP2 | u32 seed
 *   | u8 simVersionLength | simVersion (ASCII)
 *   | per bout: u16 frames | frames × u8 P1 inputs | frames × u8 P2 inputs
 *
 * Bout i is simulated from `sim.init({ seed, styleP1, styleP2, bout: i })`.
 */
export interface MatchReplay {
  simVersion: string;
  format: 1 | 3;
  seed: number;
  styleP1: number;
  styleP2: number;
  bouts: { p1: Uint8Array; p2: Uint8Array }[];
}

const MAGIC = [0x54, 0x57, 0x52, 0x31]; // "TWR1"
export const MAX_REPLAY_BYTES = 16 * 1024;
const MAX_VERSION_LENGTH = 32;
const VERSION_RE = /^[A-Za-z0-9._-]{1,32}$/;

export function encodeReplay(r: MatchReplay): Uint8Array {
  if (!VERSION_RE.test(r.simVersion)) throw new RangeError('bad simVersion');
  let size = 4 + 4 + 4 + 1 + r.simVersion.length;
  for (const b of r.bouts) {
    if (b.p1.length !== b.p2.length || b.p1.length > 0xffff) throw new RangeError('bad bout length');
    size += 2 + b.p1.length * 2;
  }
  const out = new Uint8Array(size);
  const dv = new DataView(out.buffer);
  out.set(MAGIC, 0);
  let o = 4;
  dv.setUint8(o++, r.format);
  dv.setUint8(o++, r.bouts.length);
  dv.setUint8(o++, r.styleP1);
  dv.setUint8(o++, r.styleP2);
  dv.setUint32(o, r.seed >>> 0, true); o += 4;
  dv.setUint8(o++, r.simVersion.length);
  for (let i = 0; i < r.simVersion.length; i++) out[o++] = r.simVersion.charCodeAt(i);
  for (const b of r.bouts) {
    dv.setUint16(o, b.p1.length, true); o += 2;
    out.set(b.p1, o); o += b.p1.length;
    out.set(b.p2, o); o += b.p2.length;
  }
  return out;
}

export type DecodeResult = { ok: true; replay: MatchReplay } | { ok: false; error: string };

/** Never throws; the bytes come from an untrusted client. */
export function decodeReplay(bytes: Uint8Array): DecodeResult {
  const fail = (error: string): DecodeResult => ({ ok: false, error });
  if (!(bytes instanceof Uint8Array)) return fail('not bytes');
  if (bytes.length > MAX_REPLAY_BYTES) return fail('too large');
  if (bytes.length < 13) return fail('truncated header');
  for (let i = 0; i < 4; i++) if (bytes[i] !== MAGIC[i]) return fail('bad magic');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 4;
  const format = dv.getUint8(o++);
  const boutCount = dv.getUint8(o++);
  const styleP1 = dv.getUint8(o++);
  const styleP2 = dv.getUint8(o++);
  const seed = dv.getUint32(o, true); o += 4;
  const vlen = dv.getUint8(o++);
  if (format !== 1 && format !== 3) return fail('bad format');
  if (boutCount < 1 || boutCount > format) return fail('bad bout count');
  if (vlen < 1 || vlen > MAX_VERSION_LENGTH || o + vlen > bytes.length) return fail('bad simVersion');
  let simVersion = '';
  for (let i = 0; i < vlen; i++) simVersion += String.fromCharCode(bytes[o++]!);
  if (!VERSION_RE.test(simVersion)) return fail('bad simVersion');
  const bouts: MatchReplay['bouts'] = [];
  for (let i = 0; i < boutCount; i++) {
    if (o + 2 > bytes.length) return fail('truncated bout');
    const n = dv.getUint16(o, true); o += 2;
    if (o + 2 * n > bytes.length) return fail('truncated inputs');
    bouts.push({ p1: bytes.slice(o, o + n), p2: bytes.slice(o + n, o + 2 * n) });
    o += 2 * n;
  }
  if (o !== bytes.length) return fail('trailing bytes');
  return { ok: true, replay: { simVersion, format, seed, styleP1, styleP2, bouts } };
}

export interface VerifiedMatch {
  /** Winner of each bout as the sim decides it. */
  boutWinners: BoutWinner[];
  /** Match winner: 1 or 2, or 0 for a drawn match (possible in Bo1, or Bo3 with draws). */
  winner: BoutWinner;
  /** Final-state checksum of each bout. */
  checksums: number[];
  frames: number;
}

export type VerifyResult = { ok: true; match: VerifiedMatch } | { ok: false; error: string };

/**
 * Re-simulates a replay through any SimLike and derives the result from the sim alone
 * (bible §14 anti-cheat). Rejects replays that are not exactly a complete, well-formed match:
 * every bout must end on its last input frame, invalid input bytes are refused, and no bouts may
 * follow a decided match.
 */
export function verifyReplay<S>(sim: SimLike<S>, r: MatchReplay): VerifyResult {
  const fail = (error: string): VerifyResult => ({ ok: false, error });
  if (r.simVersion !== sim.simVersion) return fail('sim version mismatch');
  const winsNeeded = r.format === 1 ? 1 : 2;
  const wins = [0, 0, 0];
  const boutWinners: BoutWinner[] = [];
  const checksums: number[] = [];
  let frames = 0;
  for (let b = 0; b < r.bouts.length; b++) {
    if (wins[1]! >= winsNeeded || wins[2]! >= winsNeeded) return fail('bouts after the match was decided');
    const { p1, p2 } = r.bouts[b]!;
    if (p1.length !== p2.length) return fail('input length mismatch');
    if (p1.length === 0 || p1.length > sim.maxFrames) return fail('bad bout length');
    let state = sim.init({ seed: r.seed, styleP1: r.styleP1, styleP2: r.styleP2, bout: b });
    for (let f = 0; f < p1.length; f++) {
      const a = p1[f]!;
      const c = p2[f]!;
      if (sim.isValidInput && (!sim.isValidInput(a) || !sim.isValidInput(c))) return fail(`invalid input at bout ${b} frame ${f}`);
      if (sim.outcome(state)) return fail(`inputs after bout ${b} ended`);
      state = sim.step(state, a, c);
    }
    const out = sim.outcome(state);
    if (!out) return fail(`bout ${b} did not finish`);
    boutWinners.push(out.winner);
    checksums.push(sim.checksum(state) >>> 0);
    wins[out.winner]!++;
    frames += p1.length;
  }
  let winner: BoutWinner = 0;
  if (wins[1]! >= winsNeeded) winner = 1;
  else if (wins[2]! >= winsNeeded) winner = 2;
  else if (r.bouts.length < r.format && r.format === 3) {
    // A Bo3 replay that stops before anyone has 2 wins is incomplete unless all 3 bouts were played.
    return fail('match incomplete');
  } else {
    winner = wins[1]! > wins[2]! ? 1 : wins[2]! > wins[1]! ? 2 : 0;
  }
  return { ok: true, match: { boutWinners, winner, checksums, frames } };
}

