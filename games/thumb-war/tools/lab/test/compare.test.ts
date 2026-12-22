import { describe, expect, it } from 'vitest';
import { rng } from '../../../packages/sim/src/index.ts';
import type { BoutStat } from '../../balance/src/batch.ts';
import { summarize } from '../../balance/src/report.ts';
import { compare, difference, gateCertainty, mean, median, proportion, ratio, renderComparison } from '../src/compare.ts';
import { runBatch } from '../src/batch.ts';
import { parseProposal } from '../src/proposal.ts';

const make = (config: object) => parseProposal(JSON.stringify({ format: 'thumb-war/proposal@1', id: 'x', title: 'Wide sweet zone', status: 'DRAFT', config, reasons: { 'pin.zoneBasePermille': 'try it' } })).proposal!;

describe('statistics', () => {
  it('Wilson interval matches the published value for 10 of 100', () => {
    const e = proportion(10, 100);
    expect(e.value).toBe(0.1);
    expect(e.lo).toBeCloseTo(0.0552, 3);
    expect(e.hi).toBeCloseTo(0.1744, 3);
  });
  it('difference of two proportions matches Newcombe (56/70 vs 48/80)', () => {
    const d = difference(proportion(48, 80), proportion(56, 70));
    expect(d.value).toBeCloseTo(0.2, 6);
    expect(d.lo).toBeCloseTo(0.0524, 3);
    expect(d.hi).toBeCloseTo(0.3339, 3);
  });
  it('about 95% of intervals contain the truth (mean, ratio, median)', () => {
    const next = rng(42);
    const u = () => (next() + 0.5) / 2 ** 32;
    let m = 0, r = 0, q = 0;
    const trials = 600;
    for (let t = 0; t < trials; t++) {
      const x = Array.from({ length: 200 }, () => 1 + Math.floor(u() * 5)); // attempts 1–5, mean 3
      const y = x.map((k) => { let c = 0; for (let i = 0; i < k; i++) if (u() < 0.3) c++; return c; });
      const inside = (e: { lo: number; hi: number }, v: number) => (e.lo <= v && v <= e.hi ? 1 : 0);
      m += inside(mean(x), 3);
      r += inside(ratio(y, x), 0.3);
      q += inside(median(Array.from({ length: 200 }, () => u())), 0.5);
    }
    for (const c of [m, r, q]) { expect(c / trials).toBeGreaterThan(0.92); expect(c / trials).toBeLessThan(0.98); }
  });
  it('a rate with no attempts is "no data", not zero', () => {
    expect(Number.isNaN(ratio([0, 0], [0, 0]).value)).toBe(true);
  });
  it('gate certainty needs the whole interval on one side', () => {
    expect(gateCertainty({ value: 0.5, lo: 0.48, hi: 0.52 }, 0.45, 0.55)).toBe('PASS');
    expect(gateCertainty({ value: 0.58, lo: 0.56, hi: 0.6 }, 0.45, 0.55)).toBe('FAIL');
    expect(gateCertainty({ value: 0.56, lo: 0.54, hi: 0.58 }, 0.45, 0.55)).toBe('TOO CLOSE TO CALL');
  });
});

describe('comparison', () => {
  const wide = make({ pin: { zoneBasePermille: 600 } });
  const opts = { bouts: 1024, seed: 3 };

  it('finds nothing between identical numbers, and is byte-identical for any worker count', async () => {
    const one = await compare(null, make({}), { bouts: 256, seed: 3, workers: 1 });
    const many = await compare(null, make({}), { bouts: 256, seed: 3, workers: 4 });
    expect(JSON.stringify(many)).toBe(JSON.stringify(one));
    expect(renderComparison(one)).toBe(renderComparison(many));
    expect(one.metrics.every((m) => !m.clear && (Number.isNaN(m.diff.value) || m.diff.value === 0))).toBe(true);
    expect(one.baseline.hash).toBe(one.proposal.hash);
  });
  it('sees a real change, and leaves the baseline equal to the balance tool', async () => {
    const c = await compare(null, wide, { ...opts, workers: 4 });
    // A 60% sweet zone also makes the reversal centre huge: more reversals, fewer pins that win.
    const of = (key: string) => c.metrics.find((m) => m.key === key)!;
    expect(of('reversalRate').clear && of('reversalRate').diff.value > 0).toBe(true);
    expect(of('fallRate').clear && of('fallRate').diff.value < 0).toBe(true);
    const { runJobs, makeJobs } = await import('../../balance/src/batch.ts');
    expect(c.baseline.summary).toEqual(summarize(runJobs(makeJobs(opts.bouts, opts.seed))));
    const md = renderComparison(c);
    expect(md).toContain('pin.zoneBasePermille');
    expect(md).toContain('try it');
    expect(md).toContain('Median bout length');
    expect(JSON.parse(JSON.stringify(c)).format).toBe('thumb-war/compare@1');
  });
  it('pin outcomes add up: every pin ends in a fall, an escape, a reversal or the bell', async () => {
    const stats: BoutStat[] = await runBatch(null, 256, 9, 1);
    for (const s of stats) {
      const pins = (s.ev.pinLanded ?? 0) + (s.ev.reversal ?? 0);
      const fall = s.e === 1 ? 1 : 0;
      const known = (s.ev.kickOut ?? 0) + fall;
      expect(pins - known).toBeGreaterThanOrEqual(0);
      expect(pins - known).toBeLessThanOrEqual((s.ev.reversal ?? 0) + 1);
    }
  });
});
