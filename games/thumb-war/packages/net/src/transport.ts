import { mulberry32 } from './hash.ts';

/**
 * An unreliable, unordered datagram pipe between two peers (bible §14). The session never assumes
 * delivery or order; packets carry redundant inputs instead.
 *
 * Poll-based on purpose: the session drains `receive()` once per tick, which keeps tests and the
 * harness fully deterministic.
 */
export interface Transport {
  send(data: Uint8Array): void;
  /** Every packet delivered since the last call, in arrival order. */
  receive(): Uint8Array[];
  readonly open: boolean;
  close(): void;
}

/** Milliseconds. Real code uses performance.now(); tests use a VirtualClock. */
export interface Clock {
  now(): number;
}

export class VirtualClock implements Clock {
  private t: number;
  constructor(start = 0) {
    this.t = start;
  }
  now(): number {
    return this.t;
  }
  set(t: number): void {
    if (t < this.t) throw new RangeError('virtual time cannot go backwards');
    this.t = t;
  }
  advance(ms: number): void {
    this.set(this.t + ms);
  }
}

export const realClock: Clock = {
  now: () => (globalThis.performance ? globalThis.performance.now() : Date.now()),
};

/** Instant, lossless, in-order pair. */
export function createLoopbackPair(): [Transport, Transport] {
  const qa: Uint8Array[] = [];
  const qb: Uint8Array[] = [];
  const state = { open: true };
  const make = (inbox: Uint8Array[], outbox: Uint8Array[]): Transport => ({
    send(data) {
      if (state.open) outbox.push(data.slice());
    },
    receive() {
      return inbox.splice(0, inbox.length);
    },
    get open() {
      return state.open;
    },
    close() {
      state.open = false;
    },
  });
  return [make(qa, qb), make(qb, qa)];
}

export interface NetworkConditions {
  /** Round-trip time, ms (one way = rtt / 2). */
  rttMs: number;
  /** Extra one-way delay, uniform in [0, jitterMs]. Packets can arrive out of order. */
  jitterMs: number;
  /** Drop probability per packet, 0..1. */
  loss: number;
}

export interface LossyLinkStats {
  sent: number;
  dropped: number;
  delivered: number;
  bytes: number;
}

interface InFlight {
  at: number;
  seq: number;
  data: Uint8Array;
}

export interface LossyPair {
  a: Transport;
  b: Transport;
  /** Change conditions mid-run (e.g. a blackout to test disconnects). */
  setConditions(c: Partial<NetworkConditions>): void;
  stats: LossyLinkStats;
}

/**
 * Seeded lossy network simulator over a Clock. Each packet independently: dropped with
 * probability `loss`, else delivered after rtt/2 + U[0, jitter] ms.
 */
export function createLossyPair(conditions: NetworkConditions, clock: Clock, seed: number): LossyPair {
  const rand = mulberry32(seed);
  const cond: NetworkConditions = { ...conditions };
  const stats: LossyLinkStats = { sent: 0, dropped: 0, delivered: 0, bytes: 0 };
  const toA: InFlight[] = [];
  const toB: InFlight[] = [];
  let seq = 0;
  let open = true;

  const make = (inbox: InFlight[], outbox: InFlight[]): Transport => ({
    send(data) {
      if (!open) return;
      stats.sent++;
      stats.bytes += data.length;
      if (rand() < cond.loss) {
        stats.dropped++;
        return;
      }
      const delay = cond.rttMs / 2 + rand() * cond.jitterMs;
      outbox.push({ at: clock.now() + delay, seq: seq++, data: data.slice() });
    },
    receive() {
      const now = clock.now();
      const ready: InFlight[] = [];
      for (let i = inbox.length - 1; i >= 0; i--) {
        if (inbox[i]!.at <= now) ready.push(inbox.splice(i, 1)[0]!);
      }
      ready.sort((x, y) => x.at - y.at || x.seq - y.seq);
      stats.delivered += ready.length;
      return ready.map((r) => r.data);
    },
    get open() {
      return open;
    },
    close() {
      open = false;
    },
  });

  return {
    a: make(toA, toB),
    b: make(toB, toA),
    setConditions(c) {
      Object.assign(cond, c);
    },
    stats,
  };
}
