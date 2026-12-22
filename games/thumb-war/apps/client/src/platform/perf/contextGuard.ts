// WebGL context loss: phones drop the context under memory pressure or after a long time in the
// background. three.js re-uploads its resources when the browser restores the context; this guard
// tells the game when to freeze, when to carry on, and when the browser is not going to restore it.

type Timers = { set: (fn: () => void, ms: number) => number; clear: (id: number) => void };

export class ContextGuard {
  lost = false;
  losses = 0;
  private timer = 0;

  constructor(
    canvas: Pick<EventTarget, 'addEventListener'>,
    private cb: { onLost(losses: number): void; onRestored(losses: number): void; onGiveUp(): void },
    private giveUpMs = 6000,
    private timers: Timers = { set: (f, ms) => window.setTimeout(f, ms), clear: (id) => clearTimeout(id) },
  ) {
    // Created after the renderer, so three's own handlers for these events have already run.
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); // without this the browser never restores
      if (this.lost) return;
      this.lost = true;
      this.losses++;
      this.arm();
      this.cb.onLost(this.losses);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      if (!this.lost) return;
      this.timers.clear(this.timer);
      this.lost = false;
      this.cb.onRestored(this.losses);
    });
  }

  /** Browsers hold the restore back while the page is hidden: start the wait over on return. */
  arm(): void {
    if (!this.lost) return;
    this.timers.clear(this.timer);
    this.timer = this.timers.set(() => { if (this.lost) this.cb.onGiveUp(); }, this.giveUpMs);
  }
}
