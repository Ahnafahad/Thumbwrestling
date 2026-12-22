/**
 * JSON messages between clients and the server's Durable Objects (apps/server). Shared contract:
 * the server validates every inbound message against these shapes; clients use the types.
 *
 * Budget (bible §14, free tier counts each inbound WebSocket message as a request): a matched
 * Quick Match is ~2 HTTP upgrades + 1 join per player at the matchmaker, then per player 1 room
 * upgrade + 1 SDP (non-trickle ICE: candidates ride inside the SDP) + 1 bye, plus 1 result upload
 * each. About 14 requests per match.
 */

/** Match format sent on the wire: 1 = single bout, 3 = best of three (bible §4.9). */
export type WireFormat = 1 | 3;
export type QueuePreference = 'bo1' | 'bo3' | 'any';

// ---- Matchmaker (`GET /mm`, WebSocket) -------------------------------------------------------

export type MatchmakerClientMessage =
  | { t: 'join'; pref: QueuePreference; trophies: number }
  /** Answer to `offerOther`: move to the other queue (or 'any'). */
  | { t: 'switch'; pref: QueuePreference };

export type MatchmakerServerMessage =
  | { t: 'queued'; pref: QueuePreference }
  | { t: 'match'; room: string; token: string; slot: 0 | 1; fmt: WireFormat }
  /** Sent once after 10 s without a match in a single-format queue (bible §4.9). */
  | { t: 'offerOther'; pref: QueuePreference }
  | { t: 'error'; code: string };

// ---- Room / signaling (`GET /room/:id?token=…`, WebSocket) ----------------------------------

export type RoomClientMessage =
  | { t: 'sdp'; kind: 'offer' | 'answer'; sdp: string }
  /** Only needed if a client trickles; normally candidates are inside the SDP. */
  | { t: 'ice'; candidates: string[] }
  | { t: 'bye' };

export type RoomServerMessage =
  /** Slot 0 is the offerer. `seed` is chosen by the server so no client can pick a favourable one; replays must carry it. */
  | { t: 'joined'; slot: 0 | 1; fmt: WireFormat; seed: number; peerPresent: boolean }
  | { t: 'peer'; present: boolean }
  | { t: 'sdp'; kind: 'offer' | 'answer'; sdp: string }
  | { t: 'ice'; candidates: string[] }
  | { t: 'error'; code: string };

export const LIMITS = {
  maxSdpLength: 12_000,
  maxCandidates: 16,
  maxCandidateLength: 512,
  maxMessageBytes: 16_384,
} as const;
