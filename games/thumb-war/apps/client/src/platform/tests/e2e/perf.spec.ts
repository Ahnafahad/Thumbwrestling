import { expect, test } from '@playwright/test';
import { collectErrors, evidence, expectNotBlank, waitForState } from '../../../../tests/e2e/harness';
import { call, fight, game, home, plat } from './helpers';
import { Site } from './site';

let site: Site;
test.beforeEach(async () => { site = await new Site('v1').up(); });
test.afterEach(() => site.down());

test('context loss mid-fight: pauses, recovers with the same bout, and a repeat lowers quality', async ({ page }, info) => {
  const errors = collectErrors(page);
  await home(page, `${site.url}?quality=medium&fast&seed=5`);
  await fight(page);
  await page.waitForTimeout(1500);
  await evidence(page, info, 'ctx-1-before');
  await call(page, 'loseContext');
  await expect(page.locator('.tw-overlay')).toBeVisible();
  const frozen = await game(page);
  expect(frozen.flow).toBe('paused');
  await evidence(page, info, 'ctx-2-lost');
  await page.waitForTimeout(700);
  expect((await game(page)).frame, 'the sim must not run unseen').toBe(frozen.frame);

  await call(page, 'restoreContext');
  await expect(page.locator('.tw-overlay')).toBeHidden({ timeout: 30_000 });
  await page.tap('[data-action=resume]');
  await page.waitForFunction((f) => (window as any).__GAME__.getState().frame > f + 30, frozen.frame, { timeout: 30_000 });
  await evidence(page, info, 'ctx-3-restored');
  expect((await expectNotBlank(page, '#scene')).distinctColors).toBeGreaterThan(40);
  expect((await plat(page)).tier).toBe('medium');

  await call(page, 'loseContext');
  await page.waitForTimeout(300);
  await call(page, 'restoreContext');
  await expect(page.locator('.tw-overlay')).toBeHidden({ timeout: 30_000 });
  expect(await plat(page)).toMatchObject({ tier: 'low', losses: 2, shadowMap: 512, contextLost: false });
  expect(errors).toEqual([]);
});

test('if the browser never restores the graphics, the player gets a way out', async ({ page }) => {
  await home(page, `${site.url}?quality=low`);
  await call(page, 'loseContext');
  await page.getByRole('button', { name: 'Reload' }).tap({ timeout: 15_000 });
  await waitForState(page, 'screen', 'home', 60_000);
  expect((await plat(page)).contextLost).toBe(false);
});

test('switching tier mid-fight changes the picture settings, not the fight', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await home(page, `${site.url}?quality=high&fast&seed=5`);
  expect(await plat(page)).toMatchObject({ tier: 'high', bloom: true, shadowMap: 2048, pixelRatio: 2 });
  await fight(page);
  await page.waitForTimeout(1500);
  await evidence(page, info, 'tier-high');
  const canvas = () => page.evaluate(() => document.querySelector<HTMLCanvasElement>('#scene')!.width);
  for (const [q, want] of [
    [{ tier: 'medium', scale: 1 }, { shadowMap: 1024, pixelRatio: 1.5, bloom: false }],
    [{ tier: 'low', scale: 1 }, { shadowMap: 512, pixelRatio: 1.25 }],
    [{ tier: 'low', scale: 0.8 }, { pixelRatio: 1 }],
  ] as const) {
    const before = await game(page);
    await call(page, 'setQuality', q);
    await page.waitForFunction((f) => (window as any).__GAME__.getState().frame > f + 20, before.frame, { timeout: 30_000 });
    expect(await plat(page)).toMatchObject({ ...q, ...want });
    expect(await canvas()).toBe(Math.floor(360 * want.pixelRatio));
    await expectNotBlank(page, '#scene');
    await evidence(page, info, `tier-${q.tier}-${q.scale * 100}`);
  }
  expect((await game(page)).flow).toBe('fight');
  expect(errors).toEqual([]);
});

test('automatic choice: software GL starts low, and slow frames lower the resolution', async ({ page }) => {
  await home(page, site.url);
  const p = await plat(page);
  expect(p.signals.gpu).toMatch(/swiftshader|llvmpipe|software/i);
  expect(p).toMatchObject({ auto: true, bootTier: 'low' });
  // Fed by hand: this machine's own timings are too noisy to assert on.
  await call(page, 'setQuality', { tier: 'low', scale: 1 });
  const changes = await page.evaluate(() => {
    const g = (window as any).__GAME__.platform;
    const n = g.state().changes.length;
    g.feedIntervals(300, 1);
    g.feedIntervals(20, 15 + 45);
    return g.state().changes.slice(n);
  });
  expect(changes.length).toBeGreaterThanOrEqual(1);
});

test('a stored quality preference wins over the automatic choice', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('thumbwar.quality.pref.v1', '"medium"'));
  await home(page, site.url);
  expect(await plat(page)).toMatchObject({ auto: false, tier: 'medium' });
});

test('the sim keeps 60 ticks per second whatever the renderer manages', async ({ page }, info) => {
  await home(page, `${site.url}?quality=low&fast&seed=5`);
  await fight(page);
  const read = () => page.evaluate(() => { const s = (window as any).__GAME__.getState(); return { ticks: s.ticks, dropped: s.droppedMs, t: performance.now(), n: (window as any).__GAME__.platform.perf().interval.n }; });
  const a = await read();
  await page.waitForTimeout(6000);
  const b = await read();
  const ms = b.t - a.t - (b.dropped - a.dropped);
  const rate = ((b.ticks - a.ticks) * 1000) / ms;
  info.annotations.push({ type: 'rate', description: `${rate.toFixed(1)} ticks/s at ${(((b.n - a.n) * 1000) / ms).toFixed(1)} rendered fps (software GL)` });
  expect(rate).toBeGreaterThan(56);
  expect(rate).toBeLessThan(64);
});
