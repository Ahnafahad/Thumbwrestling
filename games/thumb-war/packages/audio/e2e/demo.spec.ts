// Smoke test: the demo page plays the whole event map in real Chromium Web Audio without errors, the output
// carries signal, mute silences it, and the rollback path cancels instead of double-playing.

import { test, expect, type Page } from '@playwright/test';

const url = new URL('../dist-demo/index.html', import.meta.url).href;
type Demo = { rms(): number; fireAll(): void; rollbackTest(): void; playBout(speed: number): Promise<void>; engine: { stats: Record<string, number>; contextState: string; setSettings(s: object): void } };

async function peakRms(page: Page, ms: number): Promise<number> {
  return page.evaluate(async (ms) => {
    const d = (window as unknown as { __AUDIO_DEMO__: Demo }).__AUDIO_DEMO__;
    let m = 0;
    const end = performance.now() + ms;
    while (performance.now() < end) { m = Math.max(m, d.rms()); await new Promise((r) => setTimeout(r, 20)); }
    return m;
  }, ms);
}

test('demo plays every event type, mutes, and handles rollback without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  await page.goto(url);

  const state = () => page.evaluate(() => (window as unknown as { __AUDIO_DEMO__: Demo }).__AUDIO_DEMO__.engine.contextState);
  expect(await state()).toBe('locked');
  await page.click('#unlock'); // real gesture → unlock
  await expect.poll(state).toBe('running');

  await page.evaluate(() => (window as unknown as { __AUDIO_DEMO__: Demo }).__AUDIO_DEMO__.fireAll());
  expect(await peakRms(page, 600)).toBeGreaterThan(0.005);
  const stats = await page.evaluate(() => (window as unknown as { __AUDIO_DEMO__: Demo }).__AUDIO_DEMO__.engine.stats);
  expect(stats.played).toBeGreaterThan(20);

  // Mute: after the tail drains the output is silent; unmute and trigger again → signal returns.
  await page.check('#mute');
  await page.waitForTimeout(400);
  await page.click('button[data-event="hitPress"]');
  expect(await peakRms(page, 300)).toBeLessThan(1e-4);
  await page.uncheck('#mute');
  await page.click('button[data-event="hitPress"]');
  expect(await peakRms(page, 300)).toBeGreaterThan(0.005);

  // Rollback: the press is cancelled once, the parry plays once.
  const before = await page.evaluate(() => (window as unknown as { __AUDIO_DEMO__: Demo }).__AUDIO_DEMO__.engine.stats);
  await page.click('#rollback');
  const after = await page.evaluate(() => (window as unknown as { __AUDIO_DEMO__: Demo }).__AUDIO_DEMO__.engine.stats);
  expect(after.cancelled - before.cancelled).toBe(1);
  expect(after.played - before.played).toBe(2 + 3); // hitPress (2 cues) + parry (3 cues), nothing replayed

  // A full bout at 6× speed through the fixed-timestep loop.
  await page.evaluate(() => (window as unknown as { __AUDIO_DEMO__: Demo }).__AUDIO_DEMO__.playBout(6));
  await page.screenshot({ path: 'test-results/demo.png' });
  expect(errors).toEqual([]);
});
