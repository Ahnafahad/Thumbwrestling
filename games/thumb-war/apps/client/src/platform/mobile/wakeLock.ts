// Keeps the screen on during a bout (Screen Wake Lock API; iOS 16.4+, Android Chrome). The browser
// drops the lock whenever the page is hidden, so it is re-requested on return. Requests are async:
// `wanted` decides what to do with one that lands after the bout already ended.

type Sentinel = { released: boolean; release(): Promise<void>; addEventListener(t: 'release', fn: () => void): void };
export type WakeLockSource = { request(type: 'screen'): Promise<Sentinel> };

export class WakeLock {
  private sentinel: Sentinel | null = null;
  private pending = false;
  private wanted = false;
  private failures = 0;

  constructor(private api: WakeLockSource | undefined = defaultSource()) {}

  get supported(): boolean { return !!this.api; }
  get held(): boolean { return !!this.sentinel; }

  set(on: boolean): void {
    if (on !== this.wanted) this.failures = 0;
    this.wanted = on;
    this.sync();
  }

  /** Call when the page becomes visible again. */
  refresh(): void {
    this.failures = 0;
    this.sync();
  }

  private sync(): void {
    if (!this.wanted) {
      const s = this.sentinel;
      this.sentinel = null;
      if (s && !s.released) void s.release().catch(() => {});
      return;
    }
    if (!this.api || this.sentinel || this.pending || this.failures > 0) return;
    this.pending = true;
    this.api.request('screen').then(
      (s) => {
        this.pending = false;
        this.sentinel = s;
        s.addEventListener('release', () => { if (this.sentinel === s) this.sentinel = null; });
        this.sync(); // releases at once if the bout ended while we waited
      },
      () => { this.pending = false; this.failures++; }, // battery saver or hidden page: retried by refresh()
    );
  }
}

/** The page's wake lock, unless a permissions policy (e.g. an embedding iframe) blocks it: then asking only logs a violation. */
function defaultSource(): WakeLockSource | undefined {
  try {
    const doc = document as Document & { permissionsPolicy?: { allowsFeature(f: string): boolean }; featurePolicy?: { allowsFeature(f: string): boolean } };
    const policy = doc.permissionsPolicy ?? doc.featurePolicy;
    if (policy && !policy.allowsFeature('screen-wake-lock')) return undefined;
    return (navigator as { wakeLock?: WakeLockSource }).wakeLock;
  } catch {
    return undefined;
  }
}
