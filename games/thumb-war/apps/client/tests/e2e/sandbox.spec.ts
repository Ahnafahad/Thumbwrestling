// Restricted contexts (bible §15.1 hardening): inside <iframe sandbox="allow-scripts"> the page has an
// opaque origin, so reading navigator.serviceWorker throws ("Service worker is disabled because the
// context is sandboxed") and so do localStorage and sessionStorage. The game must still reach Home and
// play, without offline support or saved settings.
import { expect, test } from '@playwright/test';
import { collectErrors } from './harness';

test('in a sandboxed iframe (service worker and storage throw) the game reaches Home and starts a bout', async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  // an opaque origin loads module scripts in CORS mode: let the preview server's files through
  await page.route('**/*', async (route) => {
    const r = await route.fetch();
    await route.fulfill({ response: r, headers: { ...r.headers(), 'access-control-allow-origin': '*' } });
  });
  await page.route('**/__sandbox.html', (route) => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><html><body style="margin:0"><iframe id="f" sandbox="allow-scripts" src="${baseURL}/?sw&seed=3&idlebot" style="border:0;width:100vw;height:100vh"></iframe></body></html>`,
  }));
  await page.goto('/__sandbox.html');
  const frame = page.frames().find((f) => f !== page.mainFrame())!;
  await expect.poll(() => frame.url()).toContain('?sw');
  // the context really is restricted
  expect(await frame.evaluate(() => {
    const throws = (f: () => unknown) => { try { f(); return false; } catch { return true; } };
    return { sw: throws(() => navigator.serviceWorker), ls: throws(() => localStorage), ss: throws(() => sessionStorage) };
  })).toEqual({ sw: true, ls: true, ss: true });
  await frame.waitForFunction(() => (window as any).__GAME__?.getState().screen === 'home', undefined, { timeout: 60_000 }).catch((e) => { throw new Error(`never reached Home; page errors: ${JSON.stringify(errors)}\n${e}`); });
  await frame.click('[data-action=vsai]');
  await frame.click('[data-action=start-ai]');
  await frame.waitForFunction(() => (window as any).__GAME__.getState().flow === 'fight', undefined, { timeout: 60_000 });
  // no uncaught error, and no wake-lock policy violation (the lock isn't asked for where policy forbids it)
  expect(errors).toEqual([]);
});
