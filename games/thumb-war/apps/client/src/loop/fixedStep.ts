// Fixed-timestep accumulator (bible §4.1): the sim always advances in whole 1/60 s ticks; the
// renderer interpolates between the last two ticks with `alpha`. Wall time is never clamped into
// game time. The only guard is a backlog cap for when the tab was hidden or the device stalled
// for a long time: then the excess is dropped (and reported), instead of fast-forwarding the
// fight. Online play replaces this with rollback time-sync (packages/net).

export class FixedStep {
  private acc = 0;
  /** Total ms of wall time dropped by the backlog guard (for diagnostics / tests). */
  dropped = 0;
  ticks = 0;

  constructor(
    readonly stepMs = 1000 / 60,
    readonly maxBacklogMs = 250,
  ) {}

  /** Adds wall time, runs as many whole ticks as fit, returns render alpha in [0, 1). */
  advance(elapsedMs: number, tick: () => void): number {
    if (!(elapsedMs > 0)) return this.acc / this.stepMs;
    this.acc += elapsedMs;
    if (this.acc > this.maxBacklogMs) {
      const keep = this.maxBacklogMs;
      this.dropped += this.acc - keep;
      this.acc = keep;
    }
    while (this.acc >= this.stepMs) {
      this.acc -= this.stepMs;
      this.ticks++;
      tick();
    }
    return this.acc / this.stepMs;
  }

  reset(): void {
    this.acc = 0;
  }
}
