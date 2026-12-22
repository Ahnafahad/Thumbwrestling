/** Hand-written validators for every inbound WebSocket message (no dependency, fails closed). */
import { LIMITS, type MatchmakerClientMessage, type QueuePreference, type RoomClientMessage } from '@thumb-war/net/core';
import { ABUSIVE_FRAME_LENGTH } from './limits.ts';

/** Client build / sim version, as in replays. */
export const VERSION_RE = /^[A-Za-z0-9._-]{1,32}$/;

export const MAX_TROPHIES = 100_000;

/** Frames this large are never a client bug; the caller closes the socket with 1009. */
export function isAbusiveFrame(raw: string | ArrayBuffer): boolean {
  return (typeof raw === 'string' ? raw.length : raw.byteLength) > ABUSIVE_FRAME_LENGTH;
}

/** Parses a WebSocket text frame as a JSON object, or null. Binary frames and oversize frames are rejected. */
export function parseFrame(raw: string | ArrayBuffer): Record<string, unknown> | null {
  if (typeof raw !== 'string' || raw.length > LIMITS.maxMessageBytes) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const PREFS: readonly QueuePreference[] = ['bo1', 'bo3', 'any'];
const isPref = (v: unknown): v is QueuePreference => typeof v === 'string' && (PREFS as readonly string[]).includes(v);
const onlyKeys = (o: Record<string, unknown>, keys: string[]) => Object.keys(o).every((k) => keys.includes(k));

export function toMatchmakerMessage(o: Record<string, unknown> | null): MatchmakerClientMessage | null {
  if (!o) return null;
  if (o.t === 'join' && onlyKeys(o, ['t', 'pref', 'trophies']) && isPref(o.pref) && Number.isSafeInteger(o.trophies) && (o.trophies as number) >= 0 && (o.trophies as number) <= MAX_TROPHIES) {
    return { t: 'join', pref: o.pref, trophies: o.trophies as number };
  }
  if (o.t === 'switch' && onlyKeys(o, ['t', 'pref']) && isPref(o.pref)) return { t: 'switch', pref: o.pref };
  return null;
}

/** SDP sanity: bounded, starts with the version line, no NULs. Browsers parse it; we only relay it. */
function isSdp(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= LIMITS.maxSdpLength && v.startsWith('v=0') && !v.includes('\u0000');
}

export function toRoomMessage(o: Record<string, unknown> | null): RoomClientMessage | null {
  if (!o) return null;
  if (o.t === 'sdp' && onlyKeys(o, ['t', 'kind', 'sdp']) && (o.kind === 'offer' || o.kind === 'answer') && isSdp(o.sdp)) {
    return { t: 'sdp', kind: o.kind, sdp: o.sdp };
  }
  if (o.t === 'ice' && onlyKeys(o, ['t', 'candidates']) && Array.isArray(o.candidates) && o.candidates.length >= 1 && o.candidates.length <= LIMITS.maxCandidates &&
      o.candidates.every((c) => typeof c === 'string' && c.length <= LIMITS.maxCandidateLength && (c === '' || c.startsWith('candidate:')))) {
    return { t: 'ice', candidates: o.candidates as string[] };
  }
  if (o.t === 'bye' && onlyKeys(o, ['t'])) return { t: 'bye' };
  return null;
}
