/**
 * Room tokens: `base64url(payload).base64url(HMAC-SHA256(payload))`. Minted by the Worker (matchmaker
 * or friend link), checked by the Worker before anything reaches a RoomDO. Short-lived.
 */
import type { WireFormat } from '@thumb-war/net/core';

export interface RoomClaims {
  /** Room id: 32 lowercase hex chars. */
  r: string;
  /** Slot: 0 offers, 1 answers. */
  s: 0 | 1;
  f: WireFormat;
  /** Kind: 'f' = friend room, which must already exist. Absent = matchmade, created by its first connection. */
  k?: 'f';
  /** Player id from their ticket; absent for anonymous play. Only this player ever sees the token. */
  p?: string;
  /** Expiry, unix seconds. */
  e: number;
}

export const ROOM_ID_RE = /^[0-9a-f]{32}$/;
export const TOKEN_TTL_S = 15 * 60;
const MIN_SECRET_BYTES = 32;
const enc = new TextEncoder();

export function newRoomId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function hmacKey(secret: string | undefined): Promise<CryptoKey> {
  if (!secret || enc.encode(secret).length < MIN_SECRET_BYTES) throw new Error('ROOM_SECRET missing or too short');
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function mintToken(secret: string | undefined, claims: Omit<RoomClaims, 'e'>, nowS = Math.floor(Date.now() / 1000), ttlS = TOKEN_TTL_S): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify({ ...claims, e: nowS + ttlS })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return `${payload}.${b64url(new Uint8Array(sig))}`;
}

/** Returns the claims or null. Constant-time signature check (crypto.subtle.verify). Throws only if the secret is misconfigured. */
export async function verifyToken(secret: string | undefined, token: string | null, nowS = Math.floor(Date.now() / 1000)): Promise<RoomClaims | null> {
  const k = await hmacKey(secret);
  if (!token || token.length > 512) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const sig = unb64url(parts[1]!);
  if (!sig || sig.length !== 32) return null;
  if (!(await crypto.subtle.verify('HMAC', k, sig, enc.encode(parts[0]!)))) return null;
  const raw = unb64url(parts[0]!);
  if (!raw) return null;
  let c: unknown;
  try {
    c = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return null;
  }
  if (!isClaims(c) || c.e < nowS) return null;
  return c;
}

function isClaims(c: unknown): c is RoomClaims {
  if (typeof c !== 'object' || c === null) return false;
  const o = c as Record<string, unknown>;
  return typeof o.r === 'string' && ROOM_ID_RE.test(o.r) && (o.s === 0 || o.s === 1) && (o.f === 1 || o.f === 3) && (o.k === undefined || o.k === 'f') && (o.p === undefined || typeof o.p === 'string') && Number.isSafeInteger(o.e);
}

export function b64url(b: Uint8Array): string {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function unb64url(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
    return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
}
