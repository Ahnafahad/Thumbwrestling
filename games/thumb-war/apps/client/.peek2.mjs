import { chromium, devices } from '@playwright/test';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Pixel 7'] });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
await p.goto('http://localhost:4273/?seed=8&fast&idlebot');
await p.waitForFunction(() => window.__GAME__?.getState().screen === 'home', null, { timeout: 30000 });
await p.tap('[data-action=vsai]'); await p.tap('[data-action=start-ai]');
await p.waitForFunction(() => window.__GAME__.getState().flow === 'fight');
await p.evaluate(() => { window.__T = []; for (const t of ['pointerdown','pointermove','pointerup']) document.querySelector('#gesture').addEventListener(t, (e) => window.__T.push([t, Math.round(e.timeStamp), e.clientX])); });
for (const variant of ['paced', 'burst']) {
  await p.evaluate(() => { window.__GAME__.clearInputs(); window.__T.length = 0; });
  const x0 = 150, y0 = 480;
  const T0 = Date.now() / 1000;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }], timestamp: T0 });
  for (let i = 1; i <= 4; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + 130 * i / 4, y: y0, id: 1 }], timestamp: T0 + i * 0.01 });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: T0 + 0.05 });
  await p.waitForTimeout(300);
  console.log(variant, JSON.stringify(await p.evaluate(() => ({ T: window.__T, e: window.__GAME__.getState().emits }))));
  await p.waitForTimeout(800);
}
await b.close();
