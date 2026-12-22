export interface Env {
  ROOM: DurableObjectNamespace;
  MATCHMAKER: DurableObjectNamespace;
  /** HMAC key for room tokens. `wrangler secret put ROOM_SECRET` (≥ 32 random bytes, base64). Never in wrangler.jsonc. */
  ROOM_SECRET?: string;
}
