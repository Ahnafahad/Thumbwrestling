import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadReplays, trace } from '../src/replay.ts';

const file = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const samplePath = file('../inspector/samples/shipped.json');
const sample = trace(loadReplays(fs.readFileSync(samplePath, 'utf8'), 's').replays[0]!);
const last = sample.frames.length - 1;
const PAIR = '/?a=samples/shipped.json&b=samples/example-g1.json';
const frame = (page: Page) => page.locator('#frame');

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  page.on('console', (m) => { if (m.type() === 'error') throw new Error(m.text()); });
});

test('opens a file, steps, jumps and scrubs to exact frames', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#empty')).toBeVisible();
  await page.setInputFiles('#file-a', samplePath);
  await expect(page.locator('#empty')).toBeHidden();
  await expect(frame(page)).toHaveValue('0');
  await page.keyboard.press('ArrowRight');
  await expect(frame(page)).toHaveValue('1');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(frame(page)).toHaveValue('11');
  await page.keyboard.press('ArrowLeft');
  await expect(frame(page)).toHaveValue('10');
  await page.keyboard.press('End');
  await expect(frame(page)).toHaveValue(String(last));
  await page.keyboard.press('ArrowRight');
  await expect(frame(page)).toHaveValue(String(last)); // stays at the end
  await page.keyboard.press('Home');
  await expect(frame(page)).toHaveValue('0');
  await frame(page).fill('100');
  await frame(page).press('Enter');
  await expect(page.locator('#checksum')).toHaveText(sample.frames[100]!.checksum.toString(16).padStart(8, '0'));
  const box = (await page.locator('#timeline').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + 20);
  const mid = Number(await frame(page).inputValue());
  expect(Math.abs(mid - last / 2)).toBeLessThan(last * 0.1);
});

test('shows state, input, Grip and events of the frame', async ({ page }) => {
  const f = sample.frames.findIndex((x) => x.events.some((e) => e.type === 'moveStart' && e.p === 0));
  await page.goto('/?a=samples/shipped.json');
  await expect(page.locator('main')).toBeVisible();
  await page.keyboard.press('e');
  await expect(frame(page)).toHaveValue(String(sample.frames.findIndex((x) => x.events.length > 0)));
  await frame(page).fill(String(f));
  await frame(page).press('Enter');
  const p1 = page.locator('#p0');
  await expect(p1).toContainText('startup');
  await expect(p1).toContainText('swipe');
  await expect(p1).toContainText(`${(sample.frames[f]!.bout.p[0].grip / 600).toFixed(1)} / 100`);
  await expect(page.locator('#events li[aria-current="true"]').first()).toContainText('starts');
});

test('plays in real time and pauses', async ({ page }) => {
  await page.goto('/?a=samples/shipped.json');
  await page.locator('#play').click();
  await expect.poll(async () => Number(await frame(page).inputValue())).toBeGreaterThan(20);
  await page.locator('#play').click();
  const at = await frame(page).inputValue();
  await page.waitForTimeout(200);
  await expect(frame(page)).toHaveValue(at);
});

test('compares two replays and jumps to the first difference', async ({ page }) => {
  await page.goto(PAIR);
  await expect(page.locator('#compare')).toContainText('frame 0');
  await expect(page.locator('#compare')).toContainText('different numbers');
  // same bout with one input changed by hand
  const j = JSON.parse(fs.readFileSync(samplePath, 'utf8')) as { name: string; checksums?: number[]; replay: { inputs: [string, string] } };
  const f = sample.frames.findIndex((x, i) => i > 60 && x.inputs[0] === 0 && x.bout.p[0].state === 0 && sample.frames[i - 1]!.bout.p[0].state === 0);
  const u = Buffer.from(j.replay.inputs[0], 'base64');
  u[f - 1] = 0x19;
  j.replay.inputs[0] = u.toString('base64');
  j.name = 'edited';
  await page.setInputFiles('#file-b', { name: 'edited.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j)) });
  await expect(page.locator('#compare')).toContainText(`P1 gave a different input on frame ${f}`);
  await page.keyboard.press('d');
  await expect(frame(page)).toHaveValue(String(f));
  await expect(page.locator('#warning')).toContainText('recording'); // its stored checksums no longer match
});

test('explains a broken file and never runs text from it', async ({ page }) => {
  await page.goto('/');
  await page.setInputFiles('#file-a', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"cases":[{"name":"<img src=x onerror=alert(1)>","replay":{}}]}') });
  await expect(page.locator('#warning')).toContainText('inputs');
  expect(await page.locator('#warning img').count()).toBe(0);
});

test('picks one case out of a golden file', async ({ page }) => {
  await page.goto('/');
  await page.setInputFiles('#file-a', file('../../../tests/golden/replays.json'));
  await page.locator('#pick-a').selectOption({ label: 'covers reversal' });
  await expect(page.locator('#events')).toContainText('reverses the pin');
});
