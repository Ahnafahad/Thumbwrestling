// Audio-unlock hook. Calls `unlock` from every event that browsers count as a user activation.
// `pointerdown` alone is not enough: for touch, activation happens on pointerup / touchend, so a
// context created on pointerdown can stay suspended until the next tap. The listeners stay on for
// the whole session because iOS interrupts the context again after calls and app switches;
// `unlock` must therefore be cheap and idempotent (it is: see audio/audio.ts).

const ACTIVATION = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;

export function onUserActivation(unlock: () => void, target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> = window): () => void {
  const opts = { capture: true, passive: true };
  const fn = () => unlock();
  for (const type of ACTIVATION) target.addEventListener(type, fn, opts);
  return () => { for (const type of ACTIVATION) target.removeEventListener(type, fn, opts); };
}
