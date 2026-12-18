// Studio playtest harness — canonical copy.
// Every template carries an identical copy at tests/e2e/harness.ts so a generated
// game is self-contained. `node scripts/sync-shared.mjs --check` enforces this.
import { expect, type Page, type TestInfo } from '@playwright/test';

export type GameApi = {
  getState: () => Record<string, unknown>;
  [key: string]: unknown;
};

/** Collects console errors, uncaught exceptions and failed requests. Assert on it at the end. */
export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText ?? ''}`));
  return errors;
}

/** Waits until the game exposes its test API (only present in test builds). */
export async function waitForGame(page: Page, timeout = 15_000) {
  await page.waitForFunction(() => Boolean((window as any).__GAME__?.getState), undefined, { timeout });
}

export async function gameState<T = Record<string, any>>(page: Page): Promise<T> {
  return page.evaluate(() => (window as any).__GAME__.getState());
}

/**
 * Waits until state[key] === value. For richer conditions, call
 * page.waitForFunction(() => window.__GAME__.getState()...) directly in the test.
 */
export async function waitForState(page: Page, key: string, value: unknown, timeout = 10_000) {
  await page.waitForFunction(
    ([k, v]) => (window as any).__GAME__?.getState()?.[k as string] === v,
    [key, value] as const,
    { timeout },
  );
}

/** Holds a key for a duration of real time (games read held keys per frame). */
export async function holdKey(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

export type PixelStats = {
  width: number;
  height: number;
  meanLuma: number;
  lumaStdDev: number;
  distinctColors: number; // colours bucketed to 4 bits/channel
  blank: boolean;
};

/**
 * Measures what is actually on screen inside an element (canvas, WebGL or DOM) by
 * screenshotting it and decoding the PNG in the page. Works for WebGL canvases without
 * preserveDrawingBuffer because it reads the composited screenshot, not the GL buffer.
 */
export async function pixelStats(page: Page, selector = 'canvas'): Promise<PixelStats> {
  const png = await page.locator(selector).first().screenshot();
  const b64 = png.toString('base64');
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const { data: px } = ctx.getImageData(0, 0, c.width, c.height);
    const buckets = new Set<number>();
    let sum = 0;
    let sumSq = 0;
    const n = px.length / 4;
    for (let i = 0; i < px.length; i += 4) {
      const l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      sum += l;
      sumSq += l * l;
      buckets.add(((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4));
    }
    const mean = sum / n;
    const sd = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
    return {
      width: c.width,
      height: c.height,
      meanLuma: Math.round(mean * 10) / 10,
      lumaStdDev: Math.round(sd * 10) / 10,
      distinctColors: buckets.size,
      blank: buckets.size < 3 || sd < 2,
    };
  }, b64);
}

export async function expectNotBlank(page: Page, selector = 'canvas') {
  const stats = await pixelStats(page, selector);
  expect(stats.blank, `canvas looks blank: ${JSON.stringify(stats)}`).toBe(false);
  return stats;
}

/** Saves a full-page screenshot as test evidence (attached to the report and kept on disk). */
export async function evidence(page: Page, testInfo: TestInfo, name: string) {
  const file = testInfo.outputPath(`${name}.png`);
  await page.screenshot({ path: file });
  await testInfo.attach(name, { path: file, contentType: 'image/png' });
  return file;
}

/** Rough frame-rate sample from requestAnimationFrame over `ms` milliseconds. */
export async function sampleFps(page: Page, ms = 2000): Promise<number> {
  return page.evaluate(
    (dur) =>
      new Promise<number>((resolve) => {
        let frames = 0;
        const start = performance.now();
        const tick = () => {
          frames++;
          if (performance.now() - start < dur) requestAnimationFrame(tick);
          else resolve(Math.round((frames * 1000) / (performance.now() - start)));
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
}
