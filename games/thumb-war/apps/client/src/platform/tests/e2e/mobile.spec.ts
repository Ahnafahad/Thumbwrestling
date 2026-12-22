import { expect, test } from '@playwright/test';
import { evidence, waitForState } from '../../../../tests/e2e/harness';
import { fight, game, home, plat } from './helpers';
import { Site } from './site';

let site: Site;
test.beforeEach(async () => { site = await new Site('v1').up(); });
test.afterEach(() => site.down());

test('hiding the page pauses the fight and the wake lock follows the match', async ({ page }) => {
  await page.addInitScript(() => {
    const log: string[] = ((window as any).lockLog = []);
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { log.push('on'); const s = new EventTarget() as any; s.released = false; s.release = async () => { s.released = true; log.push('off'); }; return s; } } });
    let hidden = false;
    Object.defineProperty(document, 'visibilityState', { get: () => (hidden ? 'hidden' : 'visible') });
    (window as any).setHidden = (h: boolean) => { hidden = h; document.dispatchEvent(new Event('visibilitychange')); };
  });
  await home(page, `${site.url}?quality=low&fast&seed=5`);
  const log = () => page.evaluate(() => (window as any).lockLog);
  expect(await log()).toEqual([]);
  await fight(page);
  await expect.poll(log).toEqual(['on']);
  await page.evaluate(() => (window as any).setHidden(true));
  const s = await game(page);
  expect(s.flow).toBe('paused');
  await expect.poll(log).toEqual(['on', 'off']);
  await page.evaluate(() => (window as any).setHidden(false));
  await page.waitForTimeout(500);
  expect(await game(page), 'stays paused until the player resumes').toMatchObject({ flow: 'paused', frame: s.frame });
  await page.tap('[data-action=resume]');
  await expect.poll(log).toEqual(['on', 'off', 'on']);
});

test('the OS reduced-motion switch applies while the game runs', async ({ page }) => {
  await home(page, `${site.url}?quality=low`);
  expect((await game(page)).settings.reducedMotion).toBe(false);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await game(page)).settings.reducedMotion).toBe(true);
  await page.tap('[data-action=settings]');
  await expect(page.locator('#set-reducedMotion')).toHaveAttribute('aria-checked', 'true');
});

test('rotating the phone re-fits the canvas', async ({ page }, info) => {
  await home(page, `${site.url}?quality=low&fast&seed=5`);
  await fight(page);
  const size = () => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('#scene')!; return [c.width, c.height]; });
  await page.setViewportSize({ width: 839, height: 412 });
  await expect.poll(size).toEqual([1048, 515]); // × 1.25
  expect((await plat(page)).viewport.orientation).toBe('landscape');
  await evidence(page, info, 'rotated-landscape');
  await page.setViewportSize({ width: 412, height: 839 });
  await expect.poll(size).toEqual([515, 1048]);
  await waitForState(page, 'flow', 'fight');
});
