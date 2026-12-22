// App lifecycle (bible §15.2): one place that turns visibility / pagehide / freeze / bfcache events
// into `suspend` and `resume`. Phones fire them in different orders and some fire several at once,
// so the output is deduplicated: listeners only ever see alternating suspend → resume.

export type LifecycleEvent = 'suspend' | 'resume';
type EventSource = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
type Doc = EventSource & { readonly visibilityState: DocumentVisibilityState };

export class Lifecycle {
  private listeners = new Set<(e: LifecycleEvent) => void>();
  private cleanup: (() => void)[] = [];
  suspended: boolean;

  constructor(private doc: Doc = document, win: EventSource = window) {
    this.suspended = doc.visibilityState === 'hidden';
    const on = (t: EventSource, type: string, fn: () => void) => {
      t.addEventListener(type, fn);
      this.cleanup.push(() => t.removeEventListener(type, fn));
    };
    const visible = () => { if (this.doc.visibilityState === 'visible') this.set(false); };
    on(doc, 'visibilitychange', () => this.set(this.doc.visibilityState === 'hidden'));
    on(win, 'pagehide', () => this.set(true)); // iOS app switch / navigation
    on(doc, 'freeze', () => this.set(true)); // Chrome tab freezing
    on(win, 'pageshow', visible); // back/forward cache
    on(doc, 'resume', visible);
  }

  on(fn: (e: LifecycleEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  dispose(): void {
    for (const c of this.cleanup) c();
    this.listeners.clear();
  }

  private set(suspended: boolean): void {
    if (suspended === this.suspended) return;
    this.suspended = suspended;
    for (const l of [...this.listeners]) l(suspended ? 'suspend' : 'resume');
  }
}
