// Touch → recognizer → frame queue → fixed step → toSimByte → sim, on a slow device.
//
// Regression for the "tap gives no input" CI failure. A touch was never lost there. The runner
// drew the phone viewport at ~1.5 s per frame, so a tap's pointerdown and pointerup were handled
// seconds apart, and the byte reached the sim on a tick after the test had stopped waiting. These
// tests pin what keeps a tap a tap on a slow phone:
//  - its length is measured with event timestamps, not with the time the events were handled;
//  - several gestures handled in one long frame all reach the sim, in order, one per tick;
//  - the queue never lets a later gesture overwrite a tap.
import { describe, expect, it, vi } from 'vitest';
import { ACTION, Dir, FLICK, decode } from '@thumb-war/input';
import { TAP as SIM_TAP, createBout } from '@thumb-war/sim';
import { InputBinding } from '../../src/input/bind';
import { FixedStep } from '../../src/loop/fixedStep';
import { toSimByte } from '../../src/sim/real';

// ---- a minimal DOM for InputBinding: a gesture layer and window-level key listeners
class Layer extends EventTarget {
  classList = { toggle: () => undefined };
  setPointerCapture() { /* jsdom-free stand-in */ }
}
Object.assign(globalThis, {
  addEventListener: () => undefined,
  innerWidth: 412,
  innerHeight: 915,
  screen: { width: 412, height: 915 },
});

type Pt = { type: 'pointerdown' | 'pointermove' | 'pointerup'; t: number; x: number; y: number; id?: number };
function fire(layer: Layer, p: Pt) {
  const e = new Event(p.type, { cancelable: true });
  // what the browser reports: the time the finger moved (hardware timestamp), not when JS runs
  Object.defineProperties(e, {
    timeStamp: { value: p.t }, clientX: { value: p.x }, clientY: { value: p.y }, pointerId: { value: p.id ?? 1 },
    getCoalescedEvents: { value: () => [] },
  });
  layer.dispatchEvent(e);
}

function rig() {
  const layer = new Layer();
  const binding = new InputBinding(layer as unknown as HTMLElement, () => ({ camera: 'side', leftHand: false }), () => undefined);
  binding.setEnabled(true);
  return { layer, binding };
}

/** One long animation frame: run the stepper and record which tick took which byte. */
function longFrame(binding: InputBinding, stepper: FixedStep, ms: number) {
  const taken: number[] = [];
  stepper.advance(ms, () => taken.push(binding.queue.take()));
  return taken;
}

const CX = 206, CY = 503;

describe('input on a slow device (long frames)', () => {
  it('a tap handled 2 s late is still a tap: its length comes from event timestamps', () => {
    const { layer, binding } = rig();
    // the main thread was busy: both events are handled after a 2 s frame, but the finger was down 60 ms
    const now = vi.spyOn(performance, 'now');
    now.mockReturnValue(12_000); // handled at 12.0 s…
    fire(layer, { type: 'pointerdown', t: 10_000, x: CX, y: CY });
    now.mockReturnValue(14_000); // …and at 14.0 s: measured by handling time this would be a 2 s press
    fire(layer, { type: 'pointerup', t: 10_060, x: CX, y: CY });
    now.mockRestore();
    const taken = longFrame(binding, new FixedStep(), 2000);
    expect(taken[0]).toBe(ACTION);
    expect(taken.filter(Boolean)).toEqual([ACTION]);
  });

  it('a press longer than 180 ms by timestamps is not a tap, however fast it was handled', () => {
    const { layer, binding } = rig();
    fire(layer, { type: 'pointerdown', t: 10_000, x: CX, y: CY });
    fire(layer, { type: 'pointerup', t: 10_200, x: CX, y: CY });
    expect(longFrame(binding, new FixedStep(), 17).filter(Boolean)).toEqual([]);
  });

  it('a tap, a swipe and a flick handled in one 1.6 s frame all reach the sim, in order, one per tick', () => {
    const { layer, binding } = rig();
    fire(layer, { type: 'pointerdown', t: 1000, x: CX, y: CY, id: 1 });
    fire(layer, { type: 'pointerup', t: 1060, x: CX, y: CY, id: 1 });
    // half swipe right (toward, Side Profile): 47 px ≈ 8 mm over 160 ms
    fire(layer, { type: 'pointerdown', t: 1300, x: CX, y: CY, id: 2 });
    for (let i = 1; i <= 8; i++) fire(layer, { type: 'pointermove', t: 1300 + 20 * i, x: CX + (47 * i) / 8, y: CY, id: 2 });
    fire(layer, { type: 'pointerup', t: 1468, x: CX + 47, y: CY, id: 2 });
    // fast upward flick: 60 px in 50 ms
    fire(layer, { type: 'pointerdown', t: 1700, x: CX, y: CY, id: 3 });
    for (let i = 1; i <= 4; i++) fire(layer, { type: 'pointermove', t: 1700 + 12.5 * i, x: CX, y: CY - 15 * i, id: 3 });
    fire(layer, { type: 'pointerup', t: 1758, x: CX, y: CY - 60, id: 3 });

    const stepper = new FixedStep();
    const taken = longFrame(binding, stepper, 1600);
    // the backlog guard keeps 250 ms of the 1.6 s: 15 ticks, plenty for every queued byte
    expect(taken).toHaveLength(15);
    const kinds = taken.filter(Boolean).map((b) => decode(b));
    expect(kinds.map((d) => d.kind)).toEqual(['action', 'swipe', 'swipe', 'flick']);
    expect(kinds[1]).toMatchObject({ dir: Dir.TOWARD, tier: 0 });
    expect(kinds[2]).toMatchObject({ dir: Dir.LEFT }); // the flick's own commit: up = far side in Side Profile
    expect(taken.slice(0, 4).every(Boolean)).toBe(true); // first four ticks, nothing waits a frame
  });

  it('an upgrade only replaces its own swipe commit, never a pending tap', () => {
    const { layer, binding } = rig();
    fire(layer, { type: 'pointerdown', t: 0, x: CX, y: CY, id: 1 });
    fire(layer, { type: 'pointerup', t: 60, x: CX, y: CY, id: 1 });
    // fast long swipe: commit at 4 mm, upgrade at 11 mm inside 50 ms
    fire(layer, { type: 'pointerdown', t: 100, x: CX - 60, y: CY, id: 2 });
    for (let i = 1; i <= 4; i++) fire(layer, { type: 'pointermove', t: 100 + 10 * i, x: CX - 60 + (130 * i) / 4, y: CY, id: 2 });
    fire(layer, { type: 'pointerup', t: 148, x: CX + 70, y: CY, id: 2 });
    const bytes = longFrame(binding, new FixedStep(), 1000).filter(Boolean).map((b) => decode(b));
    expect(bytes[0].kind).toBe('action');
    expect(bytes[1]).toMatchObject({ kind: 'swipe', dir: Dir.TOWARD, tier: 1 });
    expect(bytes).toHaveLength(2);
  });

  it('the sim receives a tap as its TAP byte; a FLICK outside a pin is dropped', () => {
    const b = createBout();
    expect(toSimByte(ACTION, b, 0)).toBe(SIM_TAP);
    expect(toSimByte(FLICK, b, 0)).toBe(0);
  });
});
