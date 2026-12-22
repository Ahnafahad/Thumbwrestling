// Frame-time instrumentation. TEST BUILDS ONLY: create it behind `__TEST_HOOKS__`, so production
// bundles drop this module (the vite plugin fails the build if PERF_MARKER survives).
// `interval` is rAF to rAF; `cpu` is main-thread time inside the frame callback. GPU time is not measured.

export const PERF_MARKER = '__TW_PERF__';

export type Summary = { n: number; mean: number; p50: number; p95: number; p99: number; max: number };

export function summarize(values: readonly number[]): Summary {
  if (!values.length) return { n: 0, mean: 0, p50: 0, p95: 0, p99: 0, max: 0 };
  const s = [...values].sort((a, b) => a - b);
  const at = (p: number) => s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)];
  const r = (v: number) => Math.round(v * 100) / 100;
  return { n: s.length, mean: r(s.reduce((a, b) => a + b, 0) / s.length), p50: r(at(0.5)), p95: r(at(0.95)), p99: r(at(0.99)), max: r(s[s.length - 1]) };
}

export class FrameStats {
  readonly marker = PERF_MARKER;
  private intervals: number[] = [];
  private cpu: number[] = [];
  private start = 0;
  constructor(private capacity = 3600) {}

  begin(intervalMs: number): void {
    this.push(this.intervals, intervalMs);
    this.start = performance.now();
  }
  end(): void { this.push(this.cpu, performance.now() - this.start); }
  reset(): void { this.intervals.length = this.cpu.length = 0; }
  report() {
    const interval = summarize(this.intervals);
    return { interval, cpu: summarize(this.cpu), fps: interval.mean ? Math.round(10_000 / interval.mean) / 10 : 0, over20ms: this.intervals.filter((v) => v > 20).length };
  }
  private push(a: number[], v: number): void {
    a.push(v);
    if (a.length > this.capacity) a.shift();
  }
}
