/** Every server-side cap in one place (docs/SECURITY.md explains each). Tests swap this module to shorten timeouts. */

// ---- rooms ----
/** A room lives this long after it is created; for friend rooms the clock restarts when the guest joins. */
export const ROOM_TTL_MS = 15 * 60 * 1000;
export const MAX_ROOM_MESSAGES_PER_SOCKET = 20;
export const MAX_CONNECTS_PER_SLOT = 4;
export const MAX_SDP_PER_SLOT = 4;

// ---- matchmaker ----
export const BAND_SIZE = 100; // trophies per band [TUNE]
export const WIDEN_EVERY_MS = 5_000; // +1 band of tolerance per 5 s waited [TUNE]
export const OFFER_OTHER_AFTER_MS = 10_000; // bible §4.9
/** The matchmaker never wakes itself more often than this. */
export const MIN_ALARM_GAP_MS = 2_000;
export const MAX_QUEUE = 500;
/** Sockets one client address may hold at the matchmaker (shared NATs included) [TUNE]. */
export const MAX_QUEUE_PER_CLIENT = 4;
/** A socket that hasn't joined the queue by then loses its place to the next arrival. */
export const JOIN_DEADLINE_MS = 10_000;
export const MAX_QUEUE_MESSAGES_PER_SOCKET = 6;
/** Stale waiters are dropped (the client shows the bot offer at 20 s, C18, and can rejoin). */
export const MAX_WAIT_MS = 120_000;

// ---- players and payouts ----
/** How long a player ticket works. Trophies in it can be this stale for matchmaking. */
export const TICKET_TTL_S = 6 * 60 * 60;
/** First retry when paying a verified match fails; doubles up to an hour. */
export const PAYOUT_RETRY_MS = 5_000;
/** After this the room gives up and logs it. Far inside the engine's 14-day idempotency window. */
export const PAYOUT_GIVE_UP_MS = 24 * 60 * 60 * 1000;

// ---- frames ----
/** Frames beyond this are abuse, not a client bug: the socket is closed. */
export const ABUSIVE_FRAME_LENGTH = 64 * 1024;
