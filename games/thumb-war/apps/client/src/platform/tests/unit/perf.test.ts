import { describe, expect, it } from 'vitest';
import { FixedStep } from '../../../loop/fixedStep';
import { ContextGuard } from '../../perf/contextGuard';
import { summarize } from '../../perf/frameStats';
import { Governor, GOVERNOR, type Quality } from '../../perf/governor';
import { selectTier } from '../../perf/tiers';

describe('selectTier', () => {
  it.each([
    ['desktop GPU', { coarsePointer: false, memory: 8, cores: 8, gpu: 'ANGLE (NVIDIA GeForce RTX 3060)' }, 'high'],
    ['weak laptop', { coarsePointer: false, memory: 4, cores: 4, gpu: 'Intel UHD' }, 'medium'],
    ['iPhone (no memory or GPU detail)', { coarsePointer: true, cores: 6, gpu: 'Apple GPU' }, 'medium'],
    ['Pixel 6a', { coarsePointer: true, memory: 6, cores: 8, gpu: 'Mali-G78' }, 'medium'],
    ['Galaxy A54', { coarsePointer: true, memory: 6, cores: 8, gpu: 'Mali-G68 MC4' }, 'medium'],
    ['recent Adreno', { coarsePointer: true, memory: 8, cores: 8, gpu: 'Adreno (TM) 740' }, 'medium'],
    ['old Adreno', { coarsePointer: true, memory: 4, cores: 8, gpu: 'Adreno (TM) 506' }, 'low'],
    ['old Mali', { coarsePointer: true, memory: 4, cores: 8, gpu: 'Mali-T830' }, 'low'],
    ['2 GB phone', { coarsePointer: true, memory: 2, cores: 8 }, 'low'],
    ['software GL', { coarsePointer: false, memory: 8, cores: 16, gpu: 'ANGLE (Google, Vulkan (SwiftShader Device))' }, 'low'],
    ['nothing known', { coarsePointer: false }, 'high'],
  ] as const)('%s', (_n, s, tier) => expect(selectTier(s)).toBe(tier));
});

/** Plays `seconds` of frames on a modelled device whose frame time depends on quality. */
function run(g: Governor, frameMs: (q: Quality, t: number) => number, seconds: number, log: Quality[] = []) {
  for (let t = 0; t < seconds * 1000; ) {
    const ms = frameMs(g.quality, t);
    t += ms;
    const c = g.sample(ms);
    if (c) log.push(c);
  }
  return log;
}
const fill = { low: 1, medium: 2.25, high: 6 };
const vsync = (work: number, hz = 60) => Math.max(1, Math.ceil((work * hz) / 1000 - 1e-6)) * (1000 / hz);

describe('Governor', () => {
  it('leaves a device that holds 60 fps alone', () => {
    expect(run(new Governor('high'), () => 1000 / 60, 120)).toEqual([]);
  });
  it('leaves a 120 Hz screen alone', () => {
    expect(run(new Governor('high'), () => 1000 / 120, 60)).toEqual([]);
  });
  it('ignores lone hitches and long stalls', () => {
    let i = 0;
    expect(run(new Governor('high'), () => (++i % 40 === 0 ? 60 : i % 301 === 0 ? 4000 : 1000 / 60), 120)).toEqual([]);
  });
  it('fill-bound: finds a resolution that holds 60 fps, in the same tier', () => {
    const g = new Governor('medium');
    run(g, (q) => vsync(20 * q.scale ** 2), 30);
    expect(g.quality.tier).toBe('medium');
    expect(vsync(20 * g.quality.scale ** 2)).toBeCloseTo(1000 / 60);
  });
  it('far too slow: drops tiers until it runs, and marks the tier as proven', () => {
    const g = new Governor('high');
    const work = (q: Quality) => 10 * fill[q.tier] * q.scale ** 2;
    run(g, (q) => vsync(work(q)), 60);
    expect(g.quality.tier).not.toBe('high');
    expect(vsync(work(g.quality))).toBeCloseTo(1000 / 60);
    expect(g.proven).toBe(g.quality.tier);
  });
  it('30 Hz cap (Low Power Mode): gives the original quality back and stops trying', () => {
    const g = new Governor('high');
    const log = run(g, () => 1000 / 30, 300);
    expect(g.quality).toEqual({ tier: 'high', scale: 1 });
    expect(g.limited).toBe(true);
    expect(g.proven).toBeNull();
    expect(log.length).toBeLessThanOrEqual(6);
  });
  it('judges again when a limited device changes a lot', () => {
    const g = new Governor('medium');
    run(g, () => 1000 / 30, 60);
    expect(g.limited).toBe(true);
    run(g, (q) => (q.scale === 1 ? 60 : 1000 / 60), 6);
    expect(g.limited).toBe(false);
    expect(g.quality.scale).toBeLessThan(1);
  });
  it('raises resolution again after a slow patch', () => {
    const g = new Governor('medium');
    run(g, (q, t) => (t < 5000 ? vsync(24 * q.scale ** 2) : 1000 / 60), 120);
    expect(g.quality).toEqual({ tier: 'medium', scale: 1 });
  });
  it('backs off instead of oscillating', () => {
    const g = new Governor('medium');
    const log = run(g, (q) => (q.scale > 0.85 ? 20 : 1000 / 60), 600);
    expect(g.quality.scale).toBe(0.8);
    expect(log.length).toBeLessThan(16); // raises wait 10, 20, 40, 80, 160, 160 s
  });
  it('only ever answers with known scales', () => {
    let s = 9;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const log = run(new Governor('high'), () => 5 + rnd() * 60, 900);
    for (const q of log) expect(GOVERNOR.scales).toContain(q.scale);
  });
});

describe('the simulation is independent of the render rate', () => {
  it.each([8.33, 16.67, 33.3, 100, 200])('%f ms frames: 60 ticks per second', (ms) => {
    const s = new FixedStep();
    let ticks = 0;
    let t = 0;
    while (t < 30_000) { s.advance(ms, () => ticks++); t += ms; }
    expect(Math.abs(ticks - (t * 60) / 1000)).toBeLessThanOrEqual(1);
    expect(s.dropped).toBe(0);
  });
});

describe('ContextGuard', () => {
  const setup = () => {
    const c = new EventTarget();
    const log: string[] = [];
    let timer: (() => void) | null = null;
    const g = new ContextGuard(c, { onLost: (n) => log.push(`lost${n}`), onRestored: (n) => log.push(`restored${n}`), onGiveUp: () => log.push('gaveup') }, 100, {
      set: (f) => { timer = f; return 1; }, clear: () => { timer = null; },
    });
    const fire = (t: string) => { const e = new Event(t, { cancelable: true }); c.dispatchEvent(e); return e; };
    return { g, log, fire, tick: () => timer?.() };
  };
  it('allows the restore and reports each loss once', () => {
    const { log, fire, tick, g } = setup();
    expect(fire('webglcontextlost').defaultPrevented).toBe(true);
    fire('webglcontextlost');
    expect(g.lost).toBe(true);
    fire('webglcontextrestored');
    tick();
    fire('webglcontextlost');
    expect(log).toEqual(['lost1', 'restored1', 'lost2']);
  });
  it('gives up after the timeout, but still accepts a late restore', () => {
    const { log, fire, tick } = setup();
    fire('webglcontextlost');
    tick();
    fire('webglcontextrestored');
    expect(log).toEqual(['lost1', 'gaveup', 'restored1']);
  });
});

it('summarize reports percentiles', () => {
  const s = summarize(Array.from({ length: 100 }, (_, i) => i + 1));
  expect(s).toMatchObject({ n: 100, p50: 50, p95: 95, p99: 99, max: 100, mean: 50.5 });
  expect(summarize([]).n).toBe(0);
});
