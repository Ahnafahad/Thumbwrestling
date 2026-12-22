import type { PlayerDO } from './player.ts';

export interface Env {
  ROOM: DurableObjectNamespace;
  MATCHMAKER: DurableObjectNamespace;
  PLAYER: DurableObjectNamespace<PlayerDO>;
  /** HMAC key for room tokens. `wrangler secret put ROOM_SECRET` (≥ 32 random bytes, base64). Never in wrangler.jsonc. */
  ROOM_SECRET?: string;
  /** Comma-separated extra origins allowed to call the API; same-origin is always allowed. */
  ALLOWED_ORIGINS?: string;
  /** 'on' = verified matches pay trophies and coins. Anything else = off, the default. */
  PAYOUTS?: string;
  /** Per-location rate limit shared by all isolates there (wrangler.jsonc `ratelimits`). Optional. */
  EDGE_LIMIT?: RateLimit;
}
