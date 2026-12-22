// Rollback-safe play ledger (bible §4.10: presentation de-duplicates by (frame, type, player)).
//
// After each sim advance the client passes every event of the frames it just (re)simulated, [from, to]:
// normally from = to = the new frame; after a rollback, from = the first re-simulated frame.
//  - a key not seen before → play (once, ever, while remembered)
//  - a remembered key inside [from, to] that the corrected timeline no longer emits → cancel
// Keys older than the max rollback window are final; prune them.

import type { SimEventLike } from './events.ts';

export function eventKey(e: Pick<SimEventLike, 'f' | 'type' | 'p'>): string {
  return `${e.f}:${e.type}:${e.p}`;
}

interface Entry<H> { frame: number; handle: H | null; event: SimEventLike }

export class PlayLedger<H> {
  private readonly entries = new Map<string, Entry<H>>();

  get size(): number { return this.entries.size; }

  reconcile(
    events: readonly SimEventLike[],
    from: number,
    to: number,
    play: (e: SimEventLike, key: string) => H | null,
    cancel: (handle: H, e: SimEventLike, key: string) => void,
  ): void {
    const seen = new Set<string>();
    for (const e of events) {
      if (e.f < from || e.f > to) continue;
      const key = eventKey(e);
      seen.add(key);
      if (this.entries.has(key)) continue;
      // Record before playing: a dropped play (null) must not be retried late by a re-sim.
      this.entries.set(key, { frame: e.f, handle: null, event: e });
      this.entries.get(key)!.handle = play(e, key);
    }
    for (const [key, entry] of this.entries) {
      if (entry.frame < from || entry.frame > to || seen.has(key)) continue;
      this.entries.delete(key);
      if (entry.handle !== null) cancel(entry.handle, entry.event, key);
    }
  }

  /** Forget entries for frames < beforeFrame (confirmed, can no longer roll back). */
  prune(beforeFrame: number): void {
    for (const [key, entry] of this.entries) if (entry.frame < beforeFrame) this.entries.delete(key);
  }

  clear(): void { this.entries.clear(); }
}
