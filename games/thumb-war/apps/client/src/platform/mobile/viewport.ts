// Viewport and safe areas. Resize events are coalesced to one callback per frame, and iOS reports
// the old size right after a rotation, so the size is read again 300 ms later.

export type Insets = { top: number; right: number; bottom: number; left: number };
export type ViewportInfo = { width: number; height: number; orientation: 'portrait' | 'landscape' };

export function viewportInfo(w = innerWidth, h = innerHeight): ViewportInfo {
  return { width: w, height: h, orientation: w > h ? 'landscape' : 'portrait' };
}

export function onViewportChange(fn: (v: ViewportInfo) => void): () => void {
  let last = viewportInfo();
  let raf = 0;
  let late = 0;
  const check = () => {
    raf = 0;
    const v = viewportInfo();
    if (v.width === last.width && v.height === last.height) return;
    last = v;
    fn(v);
  };
  const queue = () => { raf ||= requestAnimationFrame(check); };
  const rotated = () => { queue(); clearTimeout(late); late = window.setTimeout(queue, 300); };
  const so = screen.orientation as ScreenOrientation | undefined;
  addEventListener('resize', queue);
  addEventListener('orientationchange', rotated);
  so?.addEventListener?.('change', rotated);
  return () => {
    removeEventListener('resize', queue);
    removeEventListener('orientationchange', rotated);
    so?.removeEventListener?.('change', rotated);
    cancelAnimationFrame(raf);
    clearTimeout(late);
  };
}

/** Safe-area insets in CSS px (notch, home bar), for code that places things from JS. */
export function safeAreaInsets(): Insets {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.append(el);
  const s = getComputedStyle(el);
  const px = (v: string) => parseFloat(v) || 0;
  const out = { top: px(s.paddingTop), right: px(s.paddingRight), bottom: px(s.paddingBottom), left: px(s.paddingLeft) };
  el.remove();
  return out;
}

/** Best effort: only installed / fullscreen Android honours it. Everyone else relies on the layout. */
export async function lockPortrait(): Promise<boolean> {
  try {
    const so = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
    if (!so?.lock) return false;
    await so.lock('portrait');
    return true;
  } catch {
    return false;
  }
}
