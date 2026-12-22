// Page side of the update flow. Rules:
//  1. A new version downloads in the background and then waits.
//  2. It is applied only when the player taps "Restart", or at the very start of a visit, before
//     anything is on screen. Never while `isSafe()` is false (a match, matchmaking, a friend room).
//  3. If another tab applies it, this tab carries on with its old build and reloads once it is safe.

export type UpdateState = 'idle' | 'ready' | 'applying';

type Worker = Pick<ServiceWorker, 'state' | 'postMessage' | 'addEventListener'>;
type Registration = {
  waiting: Worker | null; installing: Worker | null;
  update(): Promise<unknown>; addEventListener(t: 'updatefound', fn: () => void): void;
};
export type Container = {
  controller: unknown;
  register(url: string, o: RegistrationOptions): Promise<Registration>;
  addEventListener(t: 'controllerchange', fn: () => void): void;
};

export type UpdateOptions = {
  container: Container;
  url: string;
  isSafe(): boolean;
  /** Still on the loading screen: a waiting update can be applied without anyone noticing. */
  isBooting(): boolean;
  reload(): void;
  onState(s: UpdateState): void;
  /** Persists across the reload: stops a reload loop if a version refuses to take over. */
  bootGuard: { get(): boolean; set(v: boolean): void };
  now?: () => number;
};

const CHECK_EVERY_MS = 30 * 60_000;

export class UpdateManager {
  state: UpdateState = 'idle';
  private reg: Registration | null = null;
  private swapped = false; // the controlling worker is newer than this page
  private hadController: boolean;
  private lastCheck = 0;

  constructor(private o: UpdateOptions) {
    this.hadController = !!o.container.controller;
    o.container.addEventListener('controllerchange', () => {
      if (!this.hadController) { this.hadController = true; return; } // first install: same build
      this.swapped = true;
      if (this.state === 'applying' && o.isSafe()) o.reload();
      else this.set('ready');
    });
  }

  async start(): Promise<void> {
    // updateViaCache 'none': the browser must never take sw.js from its HTTP cache.
    this.reg = await this.o.container.register(this.o.url, { updateViaCache: 'none' });
    this.lastCheck = this.now();
    this.reg.addEventListener('updatefound', () => this.track(this.reg!.installing));
    this.track(this.reg.installing);
    if (!this.reg.waiting) this.o.bootGuard.set(false); // the last boot-time update took over
    if (!this.reg.waiting || !this.hadController) return;
    if (this.o.isBooting() && !this.o.bootGuard.get()) {
      this.o.bootGuard.set(true);
      this.apply();
    } else this.set('ready');
  }

  /** Looks for a new version, at most every 30 minutes and never while a match needs the network. */
  check(force = false): void {
    if (!this.reg || !this.o.isSafe() || (!force && this.now() - this.lastCheck < CHECK_EVERY_MS)) return;
    this.lastCheck = this.now();
    this.reg.update().catch(() => { /* offline: try again next time */ });
  }

  /** Returns false (and does nothing) unless a version is ready and swapping is safe. */
  apply(): boolean {
    if (!this.o.isSafe()) return false;
    if (this.swapped) { this.o.reload(); return true; }
    const w = this.reg?.waiting;
    if (!w) return false;
    this.set('applying');
    w.postMessage({ type: 'SKIP_WAITING' }); // → controllerchange → reload
    return true;
  }

  private track(w: Worker | null): void {
    w?.addEventListener('statechange', () => {
      if (w.state === 'installed' && this.hadController) { this.o.bootGuard.set(false); this.set('ready'); }
    });
  }
  private now(): number { return (this.o.now ?? Date.now)(); }
  private set(s: UpdateState): void {
    if (s === this.state) return;
    this.state = s;
    this.o.onState(s);
  }
}
