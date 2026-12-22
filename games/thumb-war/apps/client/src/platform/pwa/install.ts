// "Add to home screen". Chromium fires beforeinstallprompt, which we hold back; iOS has no prompt,
// so it gets instructions (§15.2). Offered only after the player has finished a bout, and
// "Not now" is respected for 30 days.

export type InstallMode = 'prompt' | 'ios' | null;
type PromptEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'thumbwar.install.v1';
const SNOOZE_MS = 30 * 24 * 3600_000;

export function isIos(nav: { userAgent: string; maxTouchPoints: number }): boolean {
  return /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1); // iPadOS
}
/** In-app browsers (Instagram, Facebook…) cannot add to the home screen. */
const inAppBrowser = (ua: string) => /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok|musical_ly/i.test(ua);

export function isInstalled(): boolean {
  return ['standalone', 'fullscreen'].some((m) => matchMedia(`(display-mode: ${m})`).matches && !document.fullscreenElement)
    || (navigator as { standalone?: boolean }).standalone === true;
}

export class InstallPrompt {
  private event: PromptEvent | null = null;
  private memory: { bouts: number; snoozedAt: number };

  constructor(
    private env: { installed: boolean; ios: boolean; userAgent: string; store: Store | null; now?: () => number; onChange(): void },
    target: Pick<EventTarget, 'addEventListener'> = window,
  ) {
    this.memory = { bouts: 0, snoozedAt: 0 };
    try {
      const m = JSON.parse(env.store?.getItem(KEY) ?? 'null') as Partial<InstallPrompt['memory']> | null;
      if (typeof m?.bouts === 'number') this.memory.bouts = m.bouts;
      if (typeof m?.snoozedAt === 'number') this.memory.snoozedAt = m.snoozedAt;
    } catch { /* unreadable: start over */ }
    target.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); // no browser banner over a fight
      this.event = e as PromptEvent;
      env.onChange();
    });
    target.addEventListener('appinstalled', () => { this.event = null; env.installed = true; env.onChange(); });
  }

  /** What to offer right now, if anything. */
  get offer(): InstallMode {
    if (this.env.installed || this.memory.bouts < 1 || this.now() - this.memory.snoozedAt < SNOOZE_MS) return null;
    if (this.event) return 'prompt';
    return this.env.ios && !inAppBrowser(this.env.userAgent) ? 'ios' : null;
  }

  boutFinished(): void { this.memory.bouts++; this.save(); this.env.onChange(); }
  snooze(): void { this.memory.snoozedAt = this.now(); this.save(); this.env.onChange(); }

  /** Must be called from a tap. */
  async prompt(): Promise<boolean> {
    const e = this.event;
    if (!e) return false;
    this.event = null; // each event can be used once
    await e.prompt();
    const accepted = (await e.userChoice).outcome === 'accepted';
    if (!accepted) this.snooze();
    this.env.onChange();
    return accepted;
  }

  private now(): number { return (this.env.now ?? Date.now)(); }
  private save(): void { try { this.env.store?.setItem(KEY, JSON.stringify(this.memory)); } catch { /* storage blocked */ } }
}
