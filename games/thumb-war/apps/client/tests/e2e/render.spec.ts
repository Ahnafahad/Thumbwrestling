// Quality tiers in a live fight: draw-call / triangle budget (reported, not gated) and the high-tier look.
// Regression for the brown haze (the additive light cone summed in linear HDR on the high tier and
// covered the crowd) and the 66 calls / 60,078 triangles overage from the old 14-pass bloom.
import { expect, test, type Page, type TestInfo } from '@playwright/test';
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

type Crowd = { dark: number; light: number; contrast: number; bg: [number, number, number] };

/**
 * The crowd strip above the ring: silhouettes against the lit backdrop. `dark` / `light` are the 10th
 * and 90th percentile luma (0–255) of the patch, `contrast` their difference (how well the silhouettes
 * read), and `bg` the mean RGB of the lighter half (the backdrop's hue).
 */
async function crowd(page: Page): Promise<Crowd> {
  const vp = page.viewportSize()!;
  const png = await page.screenshot({ clip: { x: vp.width * 0.05, y: vp.height * 0.1, width: vp.width * 0.9, height: vp.height * 0.18 } });
  return page.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data;
    const px: [number, number, number, number][] = [];
    for (let i = 0; i < d.length; i += 4) px.push([0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2], d[i], d[i + 1], d[i + 2]]);
    px.sort((p, q) => p[0] - q[0]);
    const at = (f: number) => px[Math.floor(f * (px.length - 1))][0];
    const top = px.slice(px.length >> 1);
    const bg = [1, 2, 3].map((k) => top.reduce((s, p) => s + p[k], 0) / top.length) as [number, number, number];
    return { dark: at(0.1), light: at(0.9), contrast: at(0.9) - at(0.1), bg };
  }, png.toString('base64'));
}

async function tiers(page: Page, info: TestInfo) {
  const errors = collectErrors(page);
  const look: Record<string, Crowd> = {};
  for (const tier of ['low', 'medium', 'high']) {
    await fight(page, tier);
    const r = await page.evaluate(() => (window as any).__GAME__.renderer());
    // Budgets are report-only (RELEASE.md, tools/ci/perf-capture.mjs): annotate, don't fail.
    const over = r.calls > BUDGET.calls || r.triangles > BUDGET.triangles;
    info.annotations.push({ type: over ? 'budget-over' : 'budget', description: `${tier}: ${r.calls} calls, ${r.triangles} triangles (budget ${BUDGET.calls} / ${BUDGET.triangles})` });
    if (over) console.warn(`[render budget] ${tier} over: ${r.calls} calls, ${r.triangles} triangles`);
    expect(await page.evaluate(() => (window as any).__GAME__.bloom()) !== null, `${tier} bloom`).toBe(tier === 'high');
    look[tier] = await crowd(page);
    await evidence(page, info, `tier-${tier}`);
  }
  info.annotations.push({ type: 'crowd', description: JSON.stringify(look) });
  // High looks like medium: no haze (backdrop not lifted), silhouettes as readable, same backdrop hue.
  const [hi, med] = [look.high, look.medium];
  expect(hi.light, JSON.stringify(look)).toBeLessThan(med.light + 12);
  expect(hi.contrast, `silhouette contrast high vs medium: ${JSON.stringify(look)}`).toBeGreaterThan(med.contrast * 0.8);
  for (let k = 0; k < 3; k++) expect(Math.abs(hi.bg[k] - med.bg[k]), `backdrop hue high vs medium: ${JSON.stringify(look)}`).toBeLessThan(10);
  expect(errors).toEqual([]);
}

test('every tier renders a fight (budget reported); high matches medium over the crowd', async ({ page }, info) => {
  test.setTimeout(180_000);
  await tiers(page, info);
});

test('phone: every tier renders a fight; high matches medium over the crowd @mobile', async ({ page }, info) => {
  test.setTimeout(240_000);
  await tiers(page, info);
});
