// Bible §16.2 (browser legs): the same golden replays must produce identical checksums in Chromium and WebKit.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';

const bundle = fs.readFileSync(new URL('../../dist-test/sim.iife.js', import.meta.url), 'utf8');

test('golden replays match the Node checksums', async ({ page, browserName }) => {
  await page.setContent('<!doctype html><title>sim determinism</title>');
  await page.addScriptTag({ content: bundle });
  const results = await page.evaluate(() => (globalThis as unknown as { ThumbSim: { runGolden: () => { name: string; ok: boolean; final: number; expectedFinal: number; firstBadCheck: number }[] } }).ThumbSim.runGolden());
  const bad = results.filter((r) => !r.ok);
  console.log(`${browserName}: ${results.length - bad.length}/${results.length} golden replays identical`);
  expect(bad, JSON.stringify(bad, null, 1)).toEqual([]);
  expect(results.length).toBeGreaterThanOrEqual(15);
});
