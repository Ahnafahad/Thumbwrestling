import { expect, test, type Page } from '@playwright/test';
import { collectErrors, evidence, expectNotBlank, waitForState } from '../../../../tests/e2e/harness';
import { call, fight, game, home, offlineReady, plat, quit } from './helpers';
import { Site } from './site';

let site: Site;
test.afterEach(() => site.down());

const waiting = (page: Page) => page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting, undefined, { timeout: 60_000 });
/** What the browser does by itself now and then, whatever the page is doing. */
const browserUpdate = (page: Page) => page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update().catch(() => {}); });

test('production build: loads and plays vs AI with the server gone', async ({ page }, info) => {
  site = await new Site('prod').up();
  const errors = collectErrors(page);
  await page.goto(site.url);
  await page.waitForSelector('#screen-home:not([hidden])', { timeout: 60_000 });
  await offlineReady(page);
  expect(site.requests.some((r) => /KTX2Loader|basis/.test(r)), 'no KTX2 transcoder download without KTX2 assets').toBe(false);
  expect(errors).toEqual([]);

  await site.down();
  await expect(page.evaluate(() => fetch('./not-cached').then(() => 'up', () => 'down'))).resolves.toBe('down');
  await page.reload();
  await page.waitForSelector('#screen-home:not([hidden])', { timeout: 60_000 });
  await page.tap('[data-action=vsai]');
  await page.tap('[data-action=start-ai]');
  await page.waitForSelector('#clock');
  await page.waitForTimeout(5000);
  const before = await page.textContent('#clock');
  await page.waitForTimeout(2500);
  expect(await page.textContent('#clock')).not.toBe(before);
  await evidence(page, info, 'offline-fight');
  await expectNotBlank(page, '#scene');
  expect(await page.evaluate(() => '__GAME__' in window)).toBe(false);
});

test('Chromium accepts the app as installable', async ({ page }) => {
  site = await new Site('prod').up();
  await page.goto(site.url);
  await offlineReady(page);
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // Playwright contexts are incognito, which Chromium always reports.
  expect(installabilityErrors.map((e) => e.errorId).filter((e) => e !== 'in-incognito')).toEqual([]);
  const m = await cdp.send('Page.getAppManifest');
  expect(m.errors).toEqual([]);
});

test('an update never lands mid-match; the player applies it from Home', async ({ page }, info) => {
  site = await new Site('v1').up();
  await home(page, `${site.url}?sw&fast&seed=5`);
  await offlineReady(page);
  expect((await plat(page)).version).toBe('e2e-1');
  await fight(page);
  await page.evaluate(() => { (window as any).samePage = true; });

  site.deploy('v2');
  const n = site.requests.length;
  await call(page, 'checkForUpdate');
  await page.waitForTimeout(500);
  expect(site.requests.length, 'our own check waits until the match is over').toBe(n);
  await browserUpdate(page);
  await waiting(page);
  await page.waitForTimeout(1000);
  expect(await game(page)).toMatchObject({ flow: 'fight' });
  expect(await plat(page)).toMatchObject({ version: 'e2e-1', update: 'ready', card: null });
  await evidence(page, info, 'update-waiting-in-fight');

  await quit(page);
  await expect(page.locator('.tw-notice')).toContainText('new version');
  expect(await page.evaluate(() => (window as any).samePage)).toBe(true);
  await evidence(page, info, 'update-card');
  await page.getByRole('button', { name: 'Restart' }).tap();
  await page.waitForFunction(() => (window as any).__GAME__?.platform.state().version === 'e2e-2', undefined, { timeout: 60_000 });
  await waitForState(page, 'screen', 'home', 60_000);
  expect((await plat(page)).card).toBeNull();
});

test('a second tab updates at start; the first tab finishes its match on the old build', async ({ page, context }) => {
  site = await new Site('v1').up();
  await home(page, `${site.url}?sw&fast&seed=5`);
  await offlineReady(page);
  const oldChunk = await page.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).map((r) => r.url).find((u) => /assets\/index-.*\.js/.test(u))!.split('?')[0]);
  await fight(page);
  site.deploy('v2');
  await browserUpdate(page);
  await waiting(page);

  const second = await context.newPage();
  await second.goto(`${site.url}?sw&fast`);
  await second.waitForFunction(() => (window as any).__GAME__?.platform.state().version === 'e2e-2', undefined, { timeout: 60_000 });
  await second.close();

  await page.bringToFront();
  expect((await plat(page)).version).toBe('e2e-1');
  expect(['fight', 'paused']).toContain((await game(page)).flow);
  // The old build's files are gone from the server but still load from the previous cache.
  expect(await page.evaluate((u) => fetch(u).then((r) => r.status), oldChunk)).toBe(200);
  await quit(page);
  await page.getByRole('button', { name: 'Restart' }).tap();
  await page.waitForFunction(() => (window as any).__GAME__?.platform.state().version === 'e2e-2', undefined, { timeout: 60_000 });
});

test('a half-finished deploy is rejected and the old version keeps working offline', async ({ page }) => {
  site = await new Site('v1').up();
  await home(page, `${site.url}?sw`);
  await offlineReady(page);
  site.deploy('v2');
  site.fail = (p) => (/index-.*\.js$/.test(p) ? 404 : null);
  await browserUpdate(page);
  await page.waitForTimeout(2000);
  expect(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())!.waiting)).toBe(false);
  await site.down();
  await page.reload();
  await waitForState(page, 'screen', 'home', 60_000);
  expect((await plat(page)).version).toBe('e2e-1');
});

for (const [name, size] of [['portrait', { width: 412, height: 839 }], ['small phone', { width: 360, height: 640 }], ['landscape', { width: 839, height: 412 }], ['small landscape', { width: 667, height: 375 }]] as const) {
  test(`install card on Home (${name})`, async ({ page }, info) => {
    site = await new Site('v1').up();
    await page.setViewportSize(size);
    await page.addInitScript(() => localStorage.setItem('thumbwar.install.v1', '{"bouts":1,"snoozedAt":0}'));
    await home(page, site.url);
    expect((await plat(page)).card).toBeNull();
    await page.evaluate(() => dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) })));
    const card = page.locator('.tw-notice');
    await expect(card).toBeVisible();
    await evidence(page, info, `install-${name.replace(' ', '-')}`);
    // it must not cover any menu button
    const c = (await card.boundingBox())!;
    for (const b of await page.locator('#screen-home button').all()) {
      const r = (await b.boundingBox())!;
      const apart = r.x + r.width <= c.x || c.x + c.width <= r.x || r.y + r.height <= c.y || c.y + c.height <= r.y;
      expect(apart, `card covers "${await b.textContent()}"`).toBe(true);
    }
    for (const b of await card.locator('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.getByRole('button', { name: 'Install' }).tap();
    await expect(card).toBeHidden(); // dismissed: snoozed
  });
}
