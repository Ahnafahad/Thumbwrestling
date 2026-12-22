// Runtime quality governor: dynamic resolution first, then tier downgrades. Pure: it is fed
// frame-to-frame intervals and answers with the new { tier, scale } when something should change.
//
// It cannot see GPU time, so it experiments and checks the result:
//  - Over budget: lower the resolution. Still over at the minimum: drop a tier.
//  - Nothing helped, even at the bottom: the frame rate is capped from outside (iOS Low Power Mode
//    runs rAF at 30 Hz) or limited by the CPU. Looking worse would buy nothing, so the original
//    quality comes back and the governor holds.
//  - Steady: try one step up. If that fails, step back and wait twice as long before the next try.
// It only ever touches presentation. The 60 Hz simulation has its own accumulator (loop/fixedStep).

import { lowerTier, type Tier } from './tiers';

export type Quality = { tier: Tier; scale: number };

export const GOVERNOR = {
  overMs: 18.5, // < 54 fps
  severeMs: 27,
  goodMs: 17.4,
  scales: [1, 0.9, 0.8, 0.7, 0.6],
  windowFrames: 45,
  settleFrames: 15, // ignored after each change (reallocation hitches)
  raiseAfterMs: 10_000,
  raiseMaxWaitMs: 160_000,
  minGain: 0.1,
  /** Longer gaps are stalls (hidden tab, loading), not a frame rate. */
  stallMs: 250,
} as const;

export class Governor {
  private buf: number[] = [];
  private skip: number = GOVERNOR.settleFrames;
  private step = 0;
  private entry: { tier: Tier; ms: number } | null = null; // state before the current slowdown
  private trial = false;
  private goodFor = 0;
  private raiseWait: number = GOVERNOR.raiseAfterMs;
  private heldAt = 0;
  /** True when lowering quality was shown not to help. */
  limited = false;
  /** Set once a lowered tier has proved to hold the frame rate: worth remembering. */
  proven: Tier | null = null;

  constructor(private tier: Tier, private readonly startTier: Tier = tier) {}

  get quality(): Quality {
    return { tier: this.tier, scale: GOVERNOR.scales[this.step] };
  }

  /** Drops one tier straight away (used after repeated context loss). */
  forceDowngrade(): Quality | null {
    const t = lowerTier(this.tier);
    return t ? this.to(t, 0) : null;
  }

  /** Forget the current window, e.g. after the app was suspended. */
  interrupt(): void {
    this.buf.length = 0;
    this.skip = GOVERNOR.settleFrames;
  }

  sample(intervalMs: number): Quality | null {
    if (!(intervalMs > 0)) return null;
    if (intervalMs > GOVERNOR.stallMs) { this.interrupt(); return null; }
    if (this.skip > 0) { this.skip--; return null; }
    this.buf.push(intervalMs);
    if (this.buf.length < GOVERNOR.windowFrames) return null;
    const total = this.buf.reduce((a, b) => a + b, 0);
    const kept = this.buf.sort((a, b) => a - b).slice(0, Math.floor(this.buf.length * 0.95)); // lone spikes
    const mean = kept.reduce((a, b) => a + b, 0) / kept.length;
    this.buf = [];
    return this.decide(mean, total);
  }

  private decide(ms: number, windowMs: number): Quality | null {
    const G = GOVERNOR;
    if (this.limited) {
      if (ms > this.heldAt * 0.7 && ms < this.heldAt * 1.4) return null;
      this.limited = false; // conditions changed: judge again
      this.entry = null;
    }
    if (ms > G.overMs) {
      this.goodFor = 0;
      if (this.trial) {
        this.trial = false;
        this.raiseWait = Math.min(G.raiseMaxWaitMs, this.raiseWait * 2);
        return this.to(this.tier, this.step + 1);
      }
      this.entry ??= { tier: this.tier, ms };
      const last = G.scales.length - 1;
      if (this.step < last) return this.to(this.tier, ms > G.severeMs ? last : this.step + 1);
      const next = lowerTier(this.tier);
      if (next) return this.to(next, 0);
      if (ms > this.entry.ms * (1 - G.minGain)) {
        this.limited = true;
        this.heldAt = ms;
        return this.to(this.entry.tier, 0);
      }
      return null; // slower than we like, but the lowest quality does help: stay
    }
    if (ms <= G.goodMs) {
      this.trial = false;
      this.entry = null;
      if (this.tier !== this.startTier) this.proven = this.tier;
      this.goodFor += windowMs;
      if (this.step > 0 && this.goodFor >= this.raiseWait) {
        this.goodFor = 0;
        this.trial = true;
        return this.to(this.tier, this.step - 1);
      }
    }
    return null;
  }

  private to(tier: Tier, step: number): Quality | null {
    if (tier === this.tier && step === this.step) return null;
    this.tier = tier;
    this.step = step;
    this.interrupt();
    return this.quality;
  }
}
