import { addressKey } from './client-key.ts';

/**
 * Per-isolate token buckets keyed by client IP. A first line of defence only: Cloudflare runs many
 * isolates, so a determined client gets N × the limit; the EDGE_LIMIT binding narrows that to one
 * approximate limit per Cloudflare location. The real caps are inside the Durable Objects (messages
 * per socket, queue size, one submission per slot).
 */
export interface Bucket {
  capacity: number;
  /** Tokens added per second. */
  refillPerS: number;
}

export const LIMITS_BY_ROUTE = {
  mm: { capacity: 6, refillPerS: 6 / 60 },
  friend: { capacity: 6, refillPerS: 6 / 60 },
  room: { capacity: 12, refillPerS: 12 / 60 },
  verify: { capacity: 6, refillPerS: 6 / 60 },
} satisfies Record<string, Bucket>;

const MAX_KEYS = 10_000;

export class RateLimiter {
  private readonly state = new Map<string, { tokens: number; at: number }>();

  take(route: keyof typeof LIMITS_BY_ROUTE, ip: string, nowMs = Date.now()): boolean {
    const b = LIMITS_BY_ROUTE[route];
    const k = `${route}|${addressKey(ip)}`;
    const s = this.state.get(k) ?? { tokens: b.capacity, at: nowMs };
    s.tokens = Math.min(b.capacity, s.tokens + ((nowMs - s.at) / 1000) * b.refillPerS);
    s.at = nowMs;
    const ok = s.tokens >= 1;
    if (ok) s.tokens -= 1;
    // Bounded memory: re-inserting keeps the map in least-recently-used order, and only the stalest
    // entry goes. Never clear it all, or filling the table would lift everyone's limit.
    this.state.delete(k);
    if (this.state.size >= MAX_KEYS) this.state.delete(this.state.keys().next().value!);
    this.state.set(k, s);
    return ok;
  }
}
