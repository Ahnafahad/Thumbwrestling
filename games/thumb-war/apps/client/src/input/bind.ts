// DOM glue for @thumb-war/input: pointer events on the full-screen gesture layer and keyboard
// events go through the pure recognizer / key map, and the results queue one byte per sim frame.
// Mouse drags behave like touch (§5.1). Coalesced pointer samples are fed in order for accuracy.

import {
  FrameInputQueue, initialState, isGameKey, keyToEmit, recognize,
  type Emit, type PointerSample, type RecognizerState, type Surface, type ViewSettings,
} from '@thumb-war/input';

export class InputBinding {
  readonly queue = new FrameInputQueue();
  private state: RecognizerState = initialState;
  enabled = false;

  constructor(
    private layer: HTMLElement,
    private view: () => ViewSettings,
    private onEmit: (e: Emit) => void,
  ) {
    const feed = (type: PointerSample['type'], e: PointerEvent) => {
      if (!this.enabled) return;
      const list = type === 'move' && typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
      for (const c of list.length ? list : [e]) this.sample({ type, id: e.pointerId, t: c.timeStamp, x: c.clientX, y: c.clientY });
    };
    layer.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      layer.setPointerCapture?.(e.pointerId);
      feed('down', e);
    });
    layer.addEventListener('pointermove', (e) => feed('move', e));
    layer.addEventListener('pointerup', (e) => feed('up', e));
    layer.addEventListener('pointercancel', (e) => feed('cancel', e));
    layer.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (!this.enabled || !isGameKey(e.code)) return;
      e.preventDefault();
      const em = keyToEmit({ code: e.code, shift: e.shiftKey, repeat: e.repeat, t: e.timeStamp }, this.view());
      if (em) this.push(em);
    });
  }

  surface(): Surface {
    return { width: innerWidth, height: innerHeight, screenShortPx: Math.min(screen.width, screen.height) };
  }

  private sample(s: PointerSample) {
    const r = recognize(this.state, s, this.surface(), this.view());
    this.state = r.state;
    for (const em of r.out) this.push(em);
  }

  private push(e: Emit) {
    this.queue.push(e);
    this.onEmit(e);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.layer.classList.toggle('on', on);
    if (!on) {
      this.state = initialState;
      this.queue.clear();
    }
  }
}
