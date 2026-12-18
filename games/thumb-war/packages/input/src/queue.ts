// Turns recognizer output (any rate) into exactly one byte per sim frame (bible §14: at most one
// non-empty input per frame). Rules:
//   - an UPGRADE replaces its own still-pending COMMIT (a fast swipe that crossed 4 mm and 11 mm
//     before the next tick becomes one full move, not two moves);
//   - everything else is FIFO, one per frame, so a commit followed by a flick in the same frame
//     sends the flick one frame later instead of dropping either;
//   - the queue is short: older entries beyond `max` are dropped (a stalled tab must not replay
//     a burst of stale swipes).

import type { Emit } from './recognizer';

export class FrameInputQueue {
  private q: Emit[] = [];
  constructor(private readonly max = 4) {}

  push(e: Emit): void {
    const last = this.q[this.q.length - 1];
    if (e.kind === 'upgrade' && last && last.kind === 'commit' && last.dir === e.dir) {
      this.q[this.q.length - 1] = e;
      return;
    }
    this.q.push(e);
    if (this.q.length > this.max) this.q.splice(0, this.q.length - this.max);
  }

  /** Byte for the next sim frame (0 when idle). */
  take(): number {
    return this.q.shift()?.byte ?? 0;
  }

  get size(): number {
    return this.q.length;
  }

  clear(): void {
    this.q.length = 0;
  }
}
