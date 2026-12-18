import { expect, test, type Page } from '@playwright/test';
import { collectErrors, evidence, expectNotBlank, gameState, sampleFps, waitForGame, waitForState } from './harness';

type Vec = { x: number; y: number };
type State = { phase: string; score: number; lives: number; best: number; player: Vec; orbs: Vec[]; hazards: Vec[] };

const ARROWS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' } as const;

/** Bot: steers toward `pick(state)` by holding real arrow keys, re-planning every 80 ms. */
async function steer(page: Page, pick: (s: State) => Vec | undefined, until: (s: State) => boolean, maxMs = 20_000) {
  const held = new Set<string>();
  const start = Date.now();
  try {
    while (Date.now() - start < maxMs) {
      const s = await gameState<State>(page);
      if (until(s)) return s;
      const t = pick(s);
      const want = new Set<string>();
      if (t) {
        if (t.x < s.player.x - 6) want.add(ARROWS.left);
        if (t.x > s.player.x + 6) want.add(ARROWS.right);
        if (t.y < s.player.y - 6) want.add(ARROWS.up);
        if (t.y > s.player.y + 6) want.add(ARROWS.down);
      }
      for (const k of held) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
      for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
      await page.waitForTimeout(80);
    }
    throw new Error(`bot timed out; last state ${JSON.stringify(await gameState(page))}`);
  } finally {
    for (const k of held) await page.keyboard.up(k);
  }
}

const nearest = (from: Vec, list: Vec[]) => list.reduce((a, b) => (Math.hypot(a.x - from.x, a.y - from.y) < Math.hypot(b.x - from.x, b.y - from.y) ? a : b));

test('full loop: title → play → score → game over → restart', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=1234&lives=1');
  await waitForGame(page);
  await waitForState(page, 'phase', 'title');
  await expectNotBlank(page);
  await evidence(page, info, '01-title');

  await page.keyboard.press('Space');
  await waitForState(page, 'phase', 'playing');
  const s0 = await gameState<State>(page);

  // Movement: holding Right moves the player right.
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight');
  const s1 = await gameState<State>(page);
  expect(s1.player.x).toBeGreaterThan(s0.player.x + 40);

  // Scoring: bot collects two orbs using real key input.
  const scored = await steer(page, (s) => nearest(s.player, s.orbs), (s) => s.score >= 2 || s.phase !== 'playing');
  if (scored.phase === 'playing') expect(scored.score).toBeGreaterThanOrEqual(2);
  await evidence(page, info, '02-gameplay');
  const stats = await expectNotBlank(page);
  info.annotations.push({ type: 'pixels', description: JSON.stringify(stats) });
  info.annotations.push({ type: 'fps', description: String(await sampleFps(page, 1500)) });

  // Game over: steer into a hazard (lives=1 via test param).
  await steer(page, (s) => nearest(s.player, s.hazards), (s) => s.phase === 'over');
  await evidence(page, info, '03-gameover');

  // Restart.
  await page.keyboard.press('Space');
  await waitForState(page, 'phase', 'playing');
  const r = await gameState<State>(page);
  expect(r.score).toBe(0);
  await evidence(page, info, '04-restart');

  expect(errors).toEqual([]);
});

test('mute toggle with M key does not throw', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=5');
  await waitForGame(page);
  await page.keyboard.press('Space');
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyM');
  expect(errors).toEqual([]);
});

test('mobile: tap to start, hold to steer, canvas fits viewport @mobile', async ({ page }, info) => {
  const errors = collectErrors(page);
  await page.goto('/?seed=99');
  await waitForGame(page);
  const box = (await page.locator('canvas').boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.width).toBeLessThanOrEqual(vp.width + 1);
  expect(box.height).toBeLessThanOrEqual(vp.height + 1);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await waitForState(page, 'phase', 'playing');
  const before = await gameState<State>(page);
  // Hold near the left edge: the player should move left.
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(400);
  await page.mouse.up();
  const after = await gameState<State>(page);
  expect(after.player.x).toBeLessThan(before.player.x - 30);
  await evidence(page, info, 'mobile-gameplay');
  await expectNotBlank(page);
  expect(errors).toEqual([]);
});
