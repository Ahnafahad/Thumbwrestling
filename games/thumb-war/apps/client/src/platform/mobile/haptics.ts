// Haptics wrapper over the Vibration API (Android; iOS Safari has none, §15.2). Named patterns keep
// durations in one place. A pulse never cuts a stronger one short, and nothing fires before the
// first user activation (browsers block it and log a warning).

export const HAPTIC = {
  tick: { pattern: [10], strength: 0 },
  clash: { pattern: [20], strength: 1 },
  press: { pattern: [25], strength: 1 },
  parry: { pattern: [40], strength: 2 },
  pin: { pattern: [50], strength: 3 },
} as const satisfies Record<string, { pattern: readonly number[]; strength: number }>;
export type HapticName = keyof typeof HAPTIC;

type Nav = { vibrate?: (p: number | number[]) => boolean; userActivation?: { hasBeenActive: boolean } };

export class Haptics {
  enabled = true;
  private until = 0;
  private strength = 0;

  constructor(private nav: Nav = navigator as Nav, private now: () => number = () => performance.now()) {}

  get supported(): boolean { return typeof this.nav.vibrate === 'function'; }

  play(name: HapticName): boolean {
    const { pattern, strength } = HAPTIC[name];
    if (!this.enabled || !this.supported || this.nav.userActivation?.hasBeenActive === false) return false;
    const t = this.now();
    if (t < this.until && strength < this.strength) return false;
    this.until = t + pattern.reduce((a, b) => a + b, 0);
    this.strength = strength;
    return this.nav.vibrate!([...pattern]);
  }

  stop(): void {
    this.until = 0;
    if (this.supported && this.nav.userActivation?.hasBeenActive !== false) this.nav.vibrate!(0);
  }
}
