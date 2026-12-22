// Crowd intensity: a base curve that follows the 30 s clock phases (bible §4.7) plus decaying, rollback-removable
// boosts from big events. All numbers [TUNE]; the final crowd identity is the CD's / sound designer's call.

import { CLOCK } from './events.ts';

export type ClockPhase = 'opening' | 'sweaty' | 'sudden' | 'bell';

export function phaseAt(frame: number): ClockPhase {
  if (frame >= CLOCK.bellAt) return 'bell';
  if (frame >= CLOCK.suddenAt) return 'sudden';
  if (frame >= CLOCK.sweatyAt) return 'sweaty';
  return 'opening';
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0…1. Opening murmur, Sweaty Palms build, Sudden Grip frenzy ramping to the bell. [TUNE] */
export function crowdBaseIntensity(frame: number): number {
  const f = Math.max(0, frame);
  switch (phaseAt(f)) {
    case 'opening': return lerp(0.2, 0.3, f / CLOCK.sweatyAt);
    case 'sweaty': return lerp(0.45, 0.6, (f - CLOCK.sweatyAt) / (CLOCK.suddenAt - CLOCK.sweatyAt));
    case 'sudden': return lerp(0.75, 0.95, (f - CLOCK.suddenAt) / (CLOCK.bellAt - CLOCK.suddenAt));
    case 'bell': return 0.95;
  }
}

interface Boost { frame: number; amount: number; decayFrames: number }

export class CrowdModel {
  private readonly boosts = new Map<string, Boost>();

  addBoost(key: string, frame: number, amount: number, decayFrames: number): void {
    this.boosts.set(key, { frame, amount, decayFrames });
  }

  removeBoost(key: string): void { this.boosts.delete(key); }

  intensity(frame: number): number {
    let i = crowdBaseIntensity(frame);
    for (const [key, b] of this.boosts) {
      const age = frame - b.frame;
      if (age < 0) continue;
      if (age >= b.decayFrames) { if (age > b.decayFrames + 600) this.boosts.delete(key); continue; }
      i += b.amount * (1 - age / b.decayFrames);
    }
    return Math.min(1, Math.max(0, i));
  }

  clear(): void { this.boosts.clear(); }
}

/** Intensity → crowd bed gain and low-pass cutoff (a busier crowd is louder and brighter). [TUNE] */
export function crowdParams(intensity: number): { gainDb: number; cutoffHz: number } {
  const i = Math.min(1, Math.max(0, intensity));
  return { gainDb: -22 + 16 * i, cutoffHz: 500 + 3500 * i * i };
}
