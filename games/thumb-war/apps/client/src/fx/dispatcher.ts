// Event → VFX/audio dispatcher (bible §4.10). Effects fire once per (frame, type, player) even
// when rollback re-simulates frames and the sim emits the same event again. Keys older than the
// rollback window are forgotten so memory stays bounded.

import type { SimEvent, SimEventType } from '../sim/api';

export type Handler = (e: SimEvent) => void;

export class EventDispatcher {
  private seen = new Map<string, number>(); // key → frame
  private handlers = new Map<SimEventType | '*', Handler[]>();
  constructor(private readonly windowFrames = 120) {}

  on(type: SimEventType | '*', h: Handler): () => void {
    const list = this.handlers.get(type) ?? [];
    list.push(h);
    this.handlers.set(type, list);
    return () => list.splice(list.indexOf(h), 1);
  }

  /** Returns how many events were new (and dispatched). */
  dispatch(events: readonly SimEvent[], currentFrame: number): number {
    let n = 0;
    for (const e of events) {
      const key = `${e.frame}:${e.type}:${e.player}`;
      if (this.seen.has(key)) continue;
      this.seen.set(key, e.frame);
      n++;
      for (const h of this.handlers.get(e.type) ?? []) h(e);
      for (const h of this.handlers.get('*') ?? []) h(e);
    }
    if (this.seen.size > 256) {
      for (const [k, f] of this.seen) if (f < currentFrame - this.windowFrames) this.seen.delete(k);
    }
    return n;
  }

  /** Call when a new bout starts (frame numbers restart). */
  reset(): void {
    this.seen.clear();
  }
}
