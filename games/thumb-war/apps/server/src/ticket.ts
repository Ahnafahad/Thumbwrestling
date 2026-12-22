/**
 * Player tickets: signed proof that the Worker authenticated a player, handed out with the profile.
 * Browsers can't put a device secret in a WebSocket header, and it must never go in a URL, so the
 * client sends this instead when it looks for a match. A ticket can only be used to play: it can't
 * read or change the profile.
 */
import { b64url, hmacKey, unb64url } from './token.ts';
import { TICKET_TTL_S } from './limits.ts';
import { PLAYER_ID_RE } from '@thumb-war/meta';

export interface Ticket {
  /** Player id. */
  p: string;
  /** Trophies when issued: matchmaking uses this instead of the client's own claim. */
  t: number;
  /** Expiry, unix seconds. */
  e: number;
}

const enc = new TextEncoder();
/** Prefix keeps a ticket from ever passing as a room token, and the reverse. */
const signed = (payload: string) => enc.encode(`player|${payload}`);

export async function mintTicket(secret: string | undefined, playerId: string, trophies: number, nowS = Math.floor(Date.now() / 1000)): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify({ p: playerId, t: trophies, e: nowS + TICKET_TTL_S } satisfies Ticket)));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), signed(payload));
  return `${payload}.${b64url(new Uint8Array(sig))}`;
}

export async function verifyTicket(secret: string | undefined, ticket: string, nowS = Math.floor(Date.now() / 1000)): Promise<Ticket | null> {
  const k = await hmacKey(secret);
  const [payload, sigText, extra] = ticket.length <= 512 ? ticket.split('.') : [];
  const sig = sigText === undefined ? null : unb64url(sigText);
  if (!payload || !sig || sig.length !== 32 || extra !== undefined) return null;
  if (!(await crypto.subtle.verify('HMAC', k, sig, signed(payload)))) return null;
  // Signed by us, so the shape is known; the checks only guard against an older format.
  const c = JSON.parse(new TextDecoder().decode(unb64url(payload)!)) as Ticket;
  if (typeof c.p !== 'string' || !PLAYER_ID_RE.test(c.p) || !Number.isSafeInteger(c.t) || !(c.e >= nowS)) return null;
  return c;
}
