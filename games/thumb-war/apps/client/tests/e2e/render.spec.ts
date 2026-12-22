// Quality tiers in a live fight: draw-call / triangle budget (reported, not gated) and the high-tier look.
// Regression for the brown haze (the additive light cone summed in linear HDR on the high tier and
// covered the crowd) and the 66 calls / 60,078 triangles overage from the old 14-pass bloom.
import { expect, test, type Page } from '@playwright/test';
import { collectErrors, evidence, waitForGame } from './harness';

const BUDGET = { calls: 60, triangles: 60_000 };

async function fight(page: Page, tier: string) {
  await page.goto(`/?quality=${tier}&seed=11&idlebot`);
  await waitForGame(page, 60_000);
  await page.waitForFunction(() => (window as any).__GAME__.getState().screen === 'home', undefined, { timeout: 60_000 });
  await page.click('[data-action=vsai]');
  await page.click('[data-action=start-ai]');
  await page.waitForFunction(() => (window as any).__GAME__.getState().flow === 'fight', undefined, { timeout: 60_000 });
  await page.waitForTimeout(1200);
}

/** Mean sRGB value (0–255) of a patch of crowd above the ring. */
async function crowdLevel(page: Page): Promise<number> {
  const vp = page.viewportSize()!;
  const png = await page.screenshot({ clip: { x: vp.width * 0.4, y: vp.height * 0.12, width: vp.width * 0.2, height: vp.height * 0.1 } });
  return page.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3;
    return s / (d.length / 4);
  }, png.toString('base64'));
}

test('every tier renders a fight (budget reported), and high has no haze over the crowd', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  const level: Record<string, number> = {};
  for (const tier of ['low', 'medium', 'high']) {
    await fight(page, tier);
    const r = await page.evaluate(() => (window as any).__GAME__.renderer());
    // Budgets are report-only (RELEASE.md, tools/ci/perf-capture.mjs): annotate, don't fail.
    const over = r.calls > BUDGET.calls || r.triangles > BUDGET.triangles;
    info.annotations.push({ type: over ? 'budget-over' : 'budget', description: `${tier}: ${r.calls} calls, ${r.triangles} triangles (budget ${BUDGET.calls} / ${BUDGET.triangles})` });
    if (over) console.warn(`[render budget] ${tier} over: ${r.calls} calls, ${r.triangles} triangles`);
    expect(await page.evaluate(() => (window as any).__GAME__.bloom()) !== null, `${tier} bloom`).toBe(tier === 'high');
    level[tier] = await crowdLevel(page);
    await evidence(page, info, `tier-${tier}`);
  }
  // The crowd reads as dark silhouettes on every tier: high within a few levels of medium.
  expect(Math.abs(level.high - level.medium), JSON.stringify(level)).toBeLessThan(12);
  expect(level.high).toBeLessThan(50);
  expect(errors).toEqual([]);
});
