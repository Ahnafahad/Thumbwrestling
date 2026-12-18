import { expect, test, type Page } from '@playwright/test';
import { collectErrors, evidence, expectNotBlank, gameState, sampleFps, waitForGame, waitForState } from './harness';

type S = { phase: string; score: number; timeLeft: number; craft: { x: number; z: number; heading: number }; gems: { x: number; z: number }[] };

/** Bot pilot: turns toward the nearest gem and throttles, using real arrow keys. */
async function pilot(page: Page, until: (s: S) => boolean, maxMs = 25_000) {
  const held = new Set<string>();
  const set = async (want: Set<string>) => {
    for (const k of held) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
    for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
  };
  const t0 = Date.now();
  try {
    while (Date.now() - t0 < maxMs) {
      const s = await gameState<S>(page);
      if (until(s)) return s;
      const g = s.gems.reduce((a, b) => (Math.hypot(a.x - s.craft.x, a.z - s.craft.z) < Math.hypot(b.x - s.craft.x, b.z - s.craft.z) ? a : b));
      const desired = Math.atan2(g.x - s.craft.x, -(g.z - s.craft.z));
      let diff = desired - s.craft.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const want = new Set<string>();
      if (diff > 0.15) want.add('ArrowRight');
      if (diff < -0.15) want.add('ArrowLeft');
      if (Math.abs(diff) < 1.2) want.add('ArrowUp');
      await set(want);
      await page.waitForTimeout(60);
    }
    throw new Error(`pilot timed out: ${JSON.stringify(await gameState(page))}`);
  } finally {
    await set(new Set());
  }
}

test('3D loop: title → fly → collect → time up → restart', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=77&round=8&low');
  await waitForGame(page);
  await waitForState(page, 'phase', 'title');
  await page.waitForTimeout(500);
  await expectNotBlank(page, '#scene');
  await evidence(page, info, '01-title');

  await page.keyboard.press('Space');
  await waitForState(page, 'phase', 'playing');
  const s = await pilot(page, (st) => st.score >= 2 || st.phase !== 'playing');
  expect(s.score).toBeGreaterThanOrEqual(2);
  await evidence(page, info, '02-gameplay');
  const px = await expectNotBlank(page, '#scene');
  const draw = await page.evaluate(() => (window as any).__GAME__.renderer());
  info.annotations.push({ type: 'pixels', description: JSON.stringify(px) });
  info.annotations.push({ type: 'renderer', description: JSON.stringify(draw) });
  info.annotations.push({ type: 'fps', description: String(await sampleFps(page, 1500)) });

  await waitForState(page, 'phase', 'over', 50_000);
  await expect(page.locator('#title')).toHaveText('TIME UP');
  await evidence(page, info, '03-gameover');

  await page.keyboard.press('Space');
  await waitForState(page, 'phase', 'playing');
  expect((await gameState<S>(page)).score).toBe(0);
  expect(errors).toEqual([]);
});

test('mobile: tap starts, drag steers @mobile', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=3');
  await waitForGame(page);
  const vp = page.viewportSize()!;
  await page.touchscreen.tap(vp.width / 2, vp.height / 2);
  await waitForState(page, 'phase', 'playing');
  const before = await gameState<S>(page);
  // Drag up from the centre = throttle forward.
  await page.mouse.move(vp.width / 2, vp.height / 2);
  await page.mouse.down();
  await page.mouse.move(vp.width / 2, vp.height / 2 - 80, { steps: 4 });
  await page.waitForTimeout(700);
  await page.mouse.up();
  const after = await gameState<S>(page);
  expect(Math.hypot(after.craft.x - before.craft.x, after.craft.z - before.craft.z)).toBeGreaterThan(1);
  await evidence(page, info, 'mobile-gameplay');
  await expectNotBlank(page, '#scene');
  expect(errors).toEqual([]);
});
