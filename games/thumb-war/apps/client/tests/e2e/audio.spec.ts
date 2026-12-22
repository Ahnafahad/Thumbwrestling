// Audio in the real client (@thumb-war/audio): locked until a gesture, unlocks on the first click, plays the
// crowd bed and sim-event sounds during a fight, and goes silent when "Mute all sound" is on.
// The level is read from a test-only AnalyserNode on the engine's output (window.__GAME__.audioRms).
import { expect, test, type Page } from '@playwright/test';
import { collectErrors, gameState, waitForGame } from './harness';

type AudioState = { state: string; stats: { played: number }; muted: boolean };
const audioState = (page: Page) => page.evaluate(() => (window as any).__GAME__.audio() as AudioState);
const waitScreen = (page: Page, screen: string) =>
  page.waitForFunction((s) => (window as any).__GAME__?.getState().screen === s, screen, { timeout: 30_000 });

async function peakRms(page: Page, ms: number): Promise<number> {
  return page.evaluate(async (ms) => {
    let m = 0;
    const end = performance.now() + ms;
    while (performance.now() < end) {
      m = Math.max(m, (window as any).__GAME__.audioRms());
      await new Promise((r) => setTimeout(r, 25));
    }
    return m;
  }, ms);
}

async function fight(page: Page) {
  await page.click('[data-action=vsai]');
  await waitScreen(page, 'vsai');
  await page.click('[data-action=start-ai]');
  await page.waitForFunction(() => (window as any).__GAME__.getState().flow === 'fight', undefined, { timeout: 15_000 });
  // a few lunges toward the idle opponent: moveStart / hitPress / whiff sounds
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Shift+ArrowRight'); await page.waitForTimeout(450); }
}

test('audio unlocks on the first gesture, plays in a fight, and mutes', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await page.goto('/?seed=5&low&fast&idlebot');
  await waitForGame(page, 30_000);
  await waitScreen(page, 'home');
  expect((await audioState(page)).state).toBe('locked'); // no sound before a gesture (iOS rule)

  await fight(page);
  await expect.poll(async () => (await audioState(page)).state).toBe('running');
  const played = (await audioState(page)).stats.played;
  expect(played).toBeGreaterThan(0);
  expect(await peakRms(page, 1200)).toBeGreaterThan(0.002);

  // Mute through Settings (pause → home → settings), then fight again: output must be silent.
  await page.keyboard.press('Escape');
  await waitScreen(page, 'pause');
  await page.click('[data-action=quit]');
  await waitScreen(page, 'home');
  await page.click('[data-action=settings]');
  await waitScreen(page, 'settings');
  await page.click('#set-muted');
  await expect(page.locator('#set-muted')).toHaveAttribute('aria-checked', 'true');
  expect((await audioState(page)).muted).toBe(true);
  await page.click('#screen-settings [data-action=back]');
  await waitScreen(page, 'home');
  await fight(page);
  expect((await audioState(page)).stats.played).toBeGreaterThan(played); // events still tracked…
  expect(await peakRms(page, 1200)).toBeLessThan(1e-4); // …but nothing reaches the output

  // the mute setting persists across a reload
  await page.reload();
  await waitForGame(page, 30_000);
  await waitScreen(page, 'home');
  expect((await gameState<{ settings: { muted?: boolean } }>(page)).settings).toBeDefined();
  expect((await audioState(page)).muted).toBe(true);
  expect(errors).toEqual([]);
});
