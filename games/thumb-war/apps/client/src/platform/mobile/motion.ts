/** Reports live changes of the OS "reduce motion" setting (the start value is read by ui/settings.ts). */
export function onReducedMotionChange(fn: (reduced: boolean) => void, mm: (q: string) => MediaQueryList = (q) => matchMedia(q)): () => void {
  const q = mm('(prefers-reduced-motion: reduce)');
  const h = (e: { matches: boolean }) => fn(e.matches);
  q.addEventListener('change', h);
  return () => q.removeEventListener('change', h);
}
