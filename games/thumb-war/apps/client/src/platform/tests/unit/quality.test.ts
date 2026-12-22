import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bootQuality, QualityController, setQualityPreference, type QualityTargets } from '../../perf/quality';

let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('navigator', { deviceMemory: 8, hardwareConcurrency: 8 });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
  vi.stubGlobal('devicePixelRatio', 3);
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

function targets() {
  let ratio = 0;
  const composer = { setPixelRatio: vi.fn(), renderTarget1: { dispose: vi.fn() }, renderTarget2: { dispose: vi.fn() } };
  const map = { dispose: vi.fn() };
  const spot = { shadow: { mapSize: { x: 2048, set(x: number) { this.x = x; } }, map: map as unknown } };
  const t = { renderer: { getPixelRatio: () => ratio, setPixelRatio: (r: number) => { ratio = r; } }, composer, spot };
  return { t: t as unknown as QualityTargets, composer, map, spot };
}

it('a tier that proved necessary is remembered for a week', () => {
  vi.useFakeTimers();
  const { t, composer, map, spot } = targets();
  const q = new QualityController(bootQuality(), t);
  expect(q.tier).toBe('high');
  expect(q.pixelRatio).toBe(2);
  for (let i = 0; i < 3000; i++) q.frame(q.tier === 'high' ? 30 : 1000 / 60);
  expect(q).toMatchObject({ tier: 'medium', bloom: false, pixelRatio: 1.5 });
  expect(spot.shadow).toMatchObject({ mapSize: { x: 1024 }, map: null });
  expect(map.dispose).toHaveBeenCalled(); // GPU memory is given back
  expect(composer.renderTarget1.dispose).toHaveBeenCalled();
  expect(bootQuality().tier).toBe('medium');
  vi.advanceTimersByTime(8 * 864e5);
  expect(bootQuality().tier).toBe('high');
});

it('an explicit choice is never overridden, and forgets what was learned', () => {
  store.set('thumbwar.quality.learned.v1', JSON.stringify({ tier: 'low', at: Date.now() }));
  expect(bootQuality().tier).toBe('low');
  setQualityPreference('high');
  const q = new QualityController(bootQuality(), targets().t);
  for (let i = 0; i < 2000; i++) q.frame(40);
  expect(q).toMatchObject({ tier: 'high', scale: 1 });
  setQualityPreference('auto');
  expect(bootQuality().tier).toBe('high');
});

it('broken stored values are ignored', () => {
  store.set('thumbwar.quality.pref.v1', '{oops');
  store.set('thumbwar.quality.learned.v1', '{"tier":"ultra"}');
  expect(bootQuality()).toMatchObject({ tier: 'high', auto: true });
});
