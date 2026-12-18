import { describe, expect, it } from 'vitest';
import { renderMarkdown, runHarness } from '../src/harness.ts';
import { createMockSim } from './mock-sim.ts';

describe('§16.3 harness (short run; the 1,000-bout run is `npm run harness`)', () => {
  it('100 bouts across RTT 20–200 / jitter 0–40 / loss 0–5% with zero desyncs', () => {
    const { summary } = runHarness(createMockSim(), 100, 12345);
    expect(summary.failures).toEqual([]);
    expect(summary.desyncs).toBe(0);
    expect(summary.maxPredicted).toBeLessThanOrEqual(8);
    expect(summary.stallTicks / summary.totalTicks).toBeLessThan(0.03);
    expect(renderMarkdown(summary, 'mock-1')).toContain('| **Desyncs** | **0** |');
  });
});
