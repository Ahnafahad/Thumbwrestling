import { describe, expect, it, vi } from 'vitest';
import { onUserActivation } from '../../mobile/audioUnlock';
import { Haptics } from '../../mobile/haptics';
import { Lifecycle } from '../../mobile/lifecycle';
import { WakeLock } from '../../mobile/wakeLock';

describe('Lifecycle', () => {
  it('turns bursts of browser events into alternating suspend / resume', () => {
    const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' as DocumentVisibilityState });
    const win = new EventTarget();
    const l = new Lifecycle(doc, win);
    const log: string[] = [];
    l.on((e) => log.push(e));
    doc.visibilityState = 'hidden';
    win.dispatchEvent(new Event('pagehide'));
    doc.dispatchEvent(new Event('visibilitychange'));
    doc.dispatchEvent(new Event('freeze'));
    doc.dispatchEvent(new Event('resume')); // resumed from freeze, still hidden
    expect(log).toEqual(['suspend']);
    doc.visibilityState = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    win.dispatchEvent(new Event('pageshow'));
    expect(log).toEqual(['suspend', 'resume']);
    l.dispose();
    win.dispatchEvent(new Event('pagehide'));
    expect(log).toHaveLength(2);
  });
});

describe('WakeLock', () => {
  const flush = () => new Promise((r) => setTimeout(r));
  const fake = () => {
    const made: { released: boolean; release(): Promise<void>; addEventListener(t: string, f: () => void): void; drop(): void }[] = [];
    const request = vi.fn(async () => {
      let cb = () => {};
      const s = { released: false, async release() { s.drop(); }, addEventListener(_: string, f: () => void) { cb = f; }, drop() { s.released = true; cb(); } };
      made.push(s);
      return s;
    });
    return { made, request };
  };
  it('holds one lock while wanted', async () => {
    const f = fake();
    const w = new WakeLock(f);
    w.set(true); w.set(true);
    await flush();
    expect(f.request).toHaveBeenCalledTimes(1);
    expect(w.held).toBe(true);
    w.set(false);
    await flush();
    expect(f.made[0].released).toBe(true);
  });
  it('releases a lock that arrives after the bout ended', async () => {
    const f = fake();
    const w = new WakeLock(f);
    w.set(true); w.set(false);
    await flush();
    expect(f.made[0].released).toBe(true);
    expect(w.held).toBe(false);
  });
  it('asks again after the browser dropped it (page hidden)', async () => {
    const f = fake();
    const w = new WakeLock(f);
    w.set(true);
    await flush();
    f.made[0].drop();
    expect(w.held).toBe(false);
    w.refresh();
    await flush();
    expect(w.held).toBe(true);
  });
  it('survives refusal without hammering the API, and missing support', async () => {
    const request = vi.fn(async () => { throw new Error('battery saver'); });
    const w = new WakeLock({ request });
    w.set(true); await flush(); w.set(true); await flush();
    expect(request).toHaveBeenCalledTimes(1);
    expect(() => new WakeLock(undefined).set(true)).not.toThrow();
  });
});

describe('Haptics', () => {
  it('never lets a weaker pulse cut a stronger one short', () => {
    let t = 0;
    const vibrate = vi.fn(() => true);
    const h = new Haptics({ vibrate }, () => t);
    expect(h.play('pin')).toBe(true);
    t = 10;
    expect(h.play('tick')).toBe(false);
    t = 60;
    expect(h.play('tick')).toBe(true);
    expect(h.play('pin')).toBe(true);
  });
  it('is silent when off, unsupported, or before the first tap', () => {
    const vibrate = vi.fn(() => true);
    expect(new Haptics({}).play('pin')).toBe(false);
    expect(new Haptics({ vibrate, userActivation: { hasBeenActive: false } }).play('pin')).toBe(false);
    const h = new Haptics({ vibrate });
    h.enabled = false;
    expect(h.play('pin')).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });
});

it('audio unlock hears touch-activation events and can be removed', () => {
  const t = new EventTarget();
  const fn = vi.fn();
  const off = onUserActivation(fn, t);
  for (const e of ['pointerup', 'touchend', 'keydown']) t.dispatchEvent(new Event(e));
  expect(fn).toHaveBeenCalledTimes(3);
  off();
  t.dispatchEvent(new Event('click'));
  expect(fn).toHaveBeenCalledTimes(3);
});
