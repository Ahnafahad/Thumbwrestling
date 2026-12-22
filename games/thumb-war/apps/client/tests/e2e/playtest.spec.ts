// Real-input playtests (bible §16.5): keyboard on desktop, real touch (CDP touch events, which the
// browser turns into touch pointer events) on a phone viewport. Assertions read game state from
// window.__GAME__ (test builds only) and pixels from the screen, not DOM alone.
import { expect, test, type CDPSession, type Page, type TestInfo } from '@playwright/test';
import { decode, Dir, type Decoded } from '@thumb-war/input';
import { collectErrors, evidence, expectNotBlank, gameState, pixelStats, sampleFps, waitForGame } from './harness';

type Input = { frame: number; byte: number; desc: string };
type State = {
  flow: string; screen: string | null; frame: number; clock: number; result: number; camera: string;
  settings: { camera: string; leftHand: boolean }; inputs: Input[]; events: string[];
  thumbs: { x: number; y: number; h: number; state: string; grip: number }[]; match: { wins: number[]; format: number };
  ikErrorMm: number[];
};

/** Built with VITE_ONLINE=1 (the online session's flag; see src/config/features.ts). */
const ONLINE_BUILD = process.env.VITE_ONLINE === '1';
const st = (page: Page) => gameState<State>(page);
const waitFlow = (page: Page, flow: string, timeout = 20_000) =>
  page.waitForFunction((f) => (window as any).__GAME__?.getState().flow === f, flow, { timeout });
const waitScreen = (page: Page, screen: string, timeout = 30_000) =>
  page.waitForFunction((s) => (window as any).__GAME__?.getState().screen === s, screen, { timeout });

/**
 * Waits until the sim has run `frames` more ticks. Input is queued by the time a CDP touch or key
 * call returns, and the frame queue hands the sim one byte per tick, so after a few ticks every
 * byte sent so far is in the log. Waiting in game ticks, not wall time, keeps the checks exact on a
 * slow runner: CI's software GL draws the phone viewport at ~1.5 s per frame, so a fixed 150 ms or
 * 5 s wait can end before the next tick. The 90 s limit only catches a game that stopped ticking.
 */
async function settle(page: Page, frames = 8) {
  const t0 = (await st(page) as unknown as { ticks: number }).ticks;
  await page.waitForFunction(([t, n]) => { const g = (window as any).__GAME__.getState(); return g.ticks >= t + n || g.flow !== 'fight'; }, [t0, frames] as const, { timeout: 90_000, polling: 100 });
  const s = await st(page);
  expect(s.flow, `the bout ended (clock ${s.clock}) before these inputs could be checked: split the test so each part has its own bout`).toBe('fight');
}

async function lastInputs(page: Page, n: number): Promise<Decoded[]> {
  await settle(page);
  const s = await st(page);
  expect(s.inputs.length, 'inputs logged after the sim ran 8 more ticks').toBeGreaterThanOrEqual(n);
  return s.inputs.slice(-n).map((i) => decode(i.byte));
}
const clearInputs = (page: Page) => page.evaluate(() => (window as any).__GAME__.clearInputs());

async function annotateRenderer(page: Page, info: TestInfo) {
  info.annotations.push({ type: 'renderer', description: JSON.stringify(await page.evaluate(() => (window as any).__GAME__.renderer())) });
  info.annotations.push({ type: 'pixels', description: JSON.stringify(await pixelStats(page, '#scene')) });
}

async function goHome(page: Page, url: string) {
  await page.goto(url);
  await waitForGame(page, 30_000);
  await waitScreen(page, 'home');
}

async function startFight(page: Page, opts: { tap?: boolean } = {}) {
  const click = (sel: string) => (opts.tap ? page.tap(sel) : page.click(sel));
  await click('[data-action=vsai]');
  await waitScreen(page, 'vsai');
  await click('[data-action=start-ai]');
  await waitFlow(page, 'fight');
}

async function setCamera(page: Page, cam: 'side' | 'knuckle', opts: { tap?: boolean } = {}) {
  const click = (sel: string) => (opts.tap ? page.tap(sel) : page.click(sel));
  await click('[data-action=settings]');
  await waitScreen(page, 'settings');
  await click(`#set-camera button[data-value=${cam}]`);
  await click('#screen-settings [data-action=back]');
  await waitScreen(page, 'home');
  expect((await st(page)).settings.camera).toBe(cam);
}

// ---------------------------------------------------------------- desktop

test('every screen is reachable and works with keyboard focus', async ({ page }, info) => {
  const errors = collectErrors(page);
  await goHome(page, '/?seed=3&low');
  await evidence(page, info, '01-home');
  await expectNotBlank(page, '#scene');
  // keyboard: the first button has focus on open, Enter activates it
  await expect(page.locator('[data-action=vsai]')).toBeFocused();

  await page.keyboard.press('Enter');
  await waitScreen(page, 'vsai');
  await page.click('#vsai-format button[data-value="3"]');
  await evidence(page, info, '02-vsai');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'home');

  // No pretend online: without the online build flag (VITE_ONLINE=1), Home offers only what works.
  if (!ONLINE_BUILD) {
    await expect(page.locator('#screen-home [data-action]')).toHaveCount(2);
    await expect(page.locator('[data-action=friend], [data-action=quick]')).toHaveCount(0);
  }

  await page.click('[data-action=settings]');
  await waitScreen(page, 'settings');
  for (const id of ['leftHand', 'reducedMotion', 'haptics', 'coachingBar', 'inputTrail']) {
    const t = page.locator(`#set-${id}`);
    const before = await t.getAttribute('aria-checked');
    await t.click();
    await expect(t).not.toHaveAttribute('aria-checked', before!);
    await t.click();
  }
  await page.locator('#set-volMusic').fill('30');
  await page.click('#set-format button[data-value="3"]');
  await page.click('#set-camera button[data-value=knuckle]');
  await evidence(page, info, '05-settings');
  // settings persist across a reload
  await page.reload();
  await waitForGame(page, 30_000);
  await waitScreen(page, 'home');
  expect((await st(page)).settings).toMatchObject({ camera: 'knuckle', format: 3 });
  expect(errors).toEqual([]);
});

test('online screens: friend link and quick match (VITE_ONLINE=1 builds only)', async ({ page }) => {
  test.skip(!ONLINE_BUILD, 'online play is off in this build: Quick Match and Challenge a Friend are hidden (config/features.ts)');
  await goHome(page, '/?seed=1');
  await page.click('[data-action=friend]');
  await waitScreen(page, 'friend');
  await page.click('[data-action=make-link]');
  await expect(page.locator('#friend-link')).toContainText('/f/');
  await expect(page.locator('#friend-link')).toContainText('fmt=1');
  await page.click('#friend-format button[data-value="3"]');
  await expect(page.locator('#friend-link')).toContainText('fmt=3');
  await page.click('#screen-friend [data-action=back]');

  await page.click('[data-action=quick]');
  await waitScreen(page, 'quick');
  await page.click('#quick-pref button[data-value=bo3]');
  await page.click('[data-action=quick-search]');
  await expect(page.locator('#quick-note')).toContainText('Searching');
  await page.click('[data-action=quick-practice]');
  await waitScreen(page, 'vsai');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'quick');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'home');
});

test('keyboard fight: bytes follow the camera, pause works, bout reaches the result screen', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await goHome(page, '/?seed=11&low&idlebot'); // mapping checks need a bout that can't end early; vs-ai.spec.ts plays the real bots
  await startFight(page);
  await expect(page.locator('#hud')).toBeVisible();
  // the chant intro uses the Hero camera, then the default Side Profile camera takes over
  expect((await st(page)).camera).toBe('side');
  await clearInputs(page);

  // Side Profile: Right = toward, Shift+Right = full toward, Up = far side (your LEFT), Space = action
  await page.keyboard.press('ArrowRight');
  expect(await lastInputs(page, 1)).toEqual([expect.objectContaining({ kind: 'swipe', dir: Dir.TOWARD, tier: 0 })]);
  await page.waitForTimeout(400);
  await clearInputs(page);
  await page.keyboard.down('Shift'); await page.keyboard.press('KeyD'); await page.keyboard.up('Shift');
  expect((await lastInputs(page, 1))[0]).toMatchObject({ kind: 'swipe', dir: Dir.TOWARD, tier: 1 });
  await page.waitForTimeout(150);
  await evidence(page, info, '10-side-lunge');
  await page.waitForTimeout(500);
  await clearInputs(page);
  await page.keyboard.press('ArrowUp');
  expect((await lastInputs(page, 1))[0]).toMatchObject({ kind: 'swipe', dir: Dir.LEFT });
  await page.waitForTimeout(400);
  await clearInputs(page);
  await page.keyboard.press('Space');
  expect((await lastInputs(page, 1))[0]).toMatchObject({ kind: 'action' });
  await expectNotBlank(page, '#scene');
  await annotateRenderer(page, info);
  info.annotations.push({ type: 'fps', description: String(await sampleFps(page, 1500)) });

  // pause / resume
  await page.keyboard.press('Escape');
  await waitScreen(page, 'pause');
  const frozen = (await st(page)).frame;
  await page.waitForTimeout(500);
  expect((await st(page)).frame).toBe(frozen);
  await evidence(page, info, '11-pause');
  await page.click('[data-action=resume]');
  await waitFlow(page, 'fight');

  // fight until the bout ends: alternate lunges and jabs toward the opponent
  const keys = ['ArrowRight', 'ArrowRight', 'Shift+ArrowRight', 'ArrowDown', 'Space'];
  let i = 0, shot = false;
  while ((await st(page)).flow === 'fight') {
    await page.keyboard.press(keys[i++ % keys.length]);
    await page.waitForTimeout(220);
    if (!shot && (await st(page)).frame > 600) { await evidence(page, info, '12-side-midfight'); shot = true; }
  }
  const end = await st(page);
  expect(end.events).toContain('moveStart');
  await waitScreen(page, 'result', 30_000);
  await evidence(page, info, '13-result');
  await expect(page.locator('.result-title')).toHaveText(/You win!|Defeat|Draw/);
  // rematch restarts cleanly
  await page.click('[data-action=rematch]');
  await page.waitForFunction(() => ['intro', 'fight'].includes((window as any).__GAME__.getState().flow));
  expect((await st(page)).match.wins).toEqual([0, 0]);
  expect(errors).toEqual([]);
});

test('keyboard in Over-the-Knuckle: Up = toward, Left = your left', async ({ page }, info) => {
  const errors = collectErrors(page);
  await goHome(page, '/?seed=4&low&fast&idlebot');
  await setCamera(page, 'knuckle');
  await startFight(page);
  expect((await st(page)).camera).toBe('knuckle');
  await clearInputs(page);
  await page.keyboard.press('KeyW');
  expect((await lastInputs(page, 1))[0]).toMatchObject({ kind: 'swipe', dir: Dir.TOWARD, tier: 0 });
  await page.waitForTimeout(400);
  await clearInputs(page);
  await page.keyboard.press('ArrowLeft');
  expect((await lastInputs(page, 1))[0]).toMatchObject({ kind: 'swipe', dir: Dir.LEFT });
  await page.waitForTimeout(300);
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowUp'); await page.keyboard.up('Shift');
  await page.waitForTimeout(260);
  await evidence(page, info, '20-knuckle-lunge');
  await expectNotBlank(page, '#scene');
  expect(errors).toEqual([]);
});

// ---------------------------------------------------------------- mobile (real touch)

/**
 * Real touch swipe through CDP: touchStart, N touchMoves, touchEnd. Each event carries the
 * timestamp a real finger would produce (`ms` spread over the moves). Software WebGL here renders
 * at ~6–10 fps and CDP waits for each frame, so without timestamps a 40 ms flick would reach the
 * page as a 600 ms drag. The recognizer reads `PointerEvent.timeStamp`, which these set.
 */
async function swipe(page: Page, cdp: CDPSession, x0: number, y0: number, dx: number, dy: number, ms = 90, steps = 6) {
  const t0 = Date.now() / 1000;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }], timestamp: t0 });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (dx * i) / steps, y: y0 + (dy * i) / steps, id: 1 }], timestamp: t0 + (ms * i) / steps / 1000 });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: t0 + (ms + 8) / 1000 });
}
/** Real-finger tap through CDP (≈ 60 ms contact), timestamped like `swipe` so slow software GL can't stretch it past the 180 ms tap limit. */
async function tapAt(cdp: CDPSession, x: number, y: number, ms = 60) {
  const t0 = Date.now() / 1000;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }], timestamp: t0 });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: t0 + ms / 1000 });
}
type EmitRec = { t: number; kind: string; desc: string };
const emits = async (page: Page) => (await st(page) as unknown as { emits: EmitRec[] }).emits;

// 1 mm ≈ 412 / 70 ≈ 5.9 CSS px on this phone. Short = 8 mm (≈ 47 px) half move, long = 22 mm.
const SHORT = 47, LONG = 130;

/** Fresh phone session: set camera / left-hand mode through Settings with taps, then start a bout.
 * Each test gets its own bout because a bout is only 30 s of game time. */
async function mobileFight(page: Page, camera: 'side' | 'knuckle', leftHand: boolean, info: TestInfo, shot?: string) {
  await goHome(page, '/?seed=8&fast&idlebot');
  if (camera !== 'side' || leftHand) {
    await page.tap('[data-action=settings]');
    await waitScreen(page, 'settings');
    await page.tap(`#set-camera button[data-value=${camera}]`);
    if (leftHand) await page.tap('#set-leftHand');
    if (shot) await evidence(page, info, shot);
    await page.tap('#screen-settings [data-action=back]');
    await waitScreen(page, 'home');
  }
  await startFight(page, { tap: true });
  expect((await st(page)).settings).toMatchObject({ camera, leftHand });
  expect((await st(page)).camera).toBe(camera);
  const vp = page.viewportSize()!;
  const cdp = await page.context().newCDPSession(page);
  // TW_CPU_THROTTLE=6 reproduces a slow phone / CI runner locally
  if (process.env.TW_CPU_THROTTLE) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.TW_CPU_THROTTLE) });
  // TW_SLOW_FRAME_MS=1600 reproduces CI's phone runs: SwiftShader takes ~1.6 s per frame in the GPU
  // process while the main thread stays free, so touches arrive on time but the game (and its
  // fixed-step ticks) only gets an animation frame every 1.6 s.
  if (process.env.TW_SLOW_FRAME_MS) await page.evaluate((ms) => {
    const raf = window.requestAnimationFrame.bind(window);
    let open = -1, next = 0;
    window.requestAnimationFrame = (cb) => raf(function gate(t: number) {
      if (t !== open && t < next) return void raf(gate);
      if (t !== open) { open = t; next = t + ms; }
      cb(t);
    });
  }, Number(process.env.TW_SLOW_FRAME_MS));
  return { cdp, cx: vp.width / 2, cy: vp.height * 0.55 };
}

async function expectSwipes(page: Page, cdp: CDPSession, cx: number, cy: number, label: string, cases: readonly (readonly [number, number, number])[]) {
  for (const [dx, dy, dir] of cases) {
    await clearInputs(page);
    await swipe(page, cdp, cx, cy, dx, dy, 160, 8);
    expect((await lastInputs(page, 1))[0], `${label} swipe ${dx},${dy}`).toMatchObject({ kind: 'swipe', dir, tier: 0 });
    await page.waitForTimeout(450); // let the move recover before the next one
  }
}

test('mobile Side Profile: touch swipes and the fast-swipe upgrade @mobile', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  const { cdp, cx, cy } = await mobileFight(page, 'side', false, info);
  // right = toward, left = away, up = far side (your LEFT), down = near side (your RIGHT)
  await expectSwipes(page, cdp, cx, cy, 'side', [[SHORT, 0, Dir.TOWARD], [-SHORT, 0, Dir.AWAY], [0, -SHORT, Dir.LEFT], [0, SHORT, Dir.RIGHT]]);
  // a long fast swipe: the half move commits at 4 mm, then upgrades at 11 mm inside the 50 ms
  // window (the frame queue may merge both into one byte)
  await clearInputs(page);
  await swipe(page, cdp, cx - 60, cy, LONG, 0, 40, 4);
  await settle(page);
  const em = await emits(page);
  expect(em.map((e) => e.kind)).toEqual(['commit', 'upgrade']);
  expect(em[1].t - em[0].t).toBeLessThanOrEqual(50);
  expect(em[1].desc).toMatch(/^toward\/full/);
  expect((await st(page)).inputs.map((i) => decode(i.byte)).at(-1)).toMatchObject({ kind: 'swipe', dir: Dir.TOWARD, tier: 1 });
  // the same distance dragged slowly stays a half move (upgrade window missed)
  await page.waitForTimeout(500);
  await clearInputs(page);
  await swipe(page, cdp, cx - 60, cy, LONG, 0, 500, 10);
  await settle(page);
  expect((await emits(page)).map((e) => e.kind)).toEqual(['commit']);
  await expectNotBlank(page, '#scene');
  expect(errors).toEqual([]);
});

// A second bout: on a slow runner one 30 s bout can't hold every check above and below.
test('mobile Side Profile: lunge, tap, flick, edge margin @mobile', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  const { cdp, cx, cy } = await mobileFight(page, 'side', false, info);
  // screenshot mid-lunge
  await page.waitForTimeout(400);
  await swipe(page, cdp, cx - 60, cy, LONG, 0, 40, 4);
  await page.waitForTimeout(220);
  await evidence(page, info, 'm02-side-lunge');
  // a quick tap is the action byte
  await page.waitForTimeout(500);
  await clearInputs(page);
  await tapAt(cdp, cx, cy);
  expect((await lastInputs(page, 1))[0]).toMatchObject({ kind: 'action' });
  // a fast upward flick emits the kick-out FLICK byte one frame after its commit
  await page.waitForTimeout(500);
  await clearInputs(page);
  await swipe(page, cdp, cx, cy, 0, -60, 50, 4);
  await settle(page);
  expect((await st(page)).inputs.map((i) => decode(i.byte).kind)).toEqual(['swipe', 'flick']);
  // a swipe starting in the 24 px edge margin is ignored (OS back-swipe zone)
  await page.waitForTimeout(400);
  await clearInputs(page);
  await swipe(page, cdp, 8, cy, SHORT, 0, 120, 6);
  await settle(page);
  expect((await st(page)).inputs).toEqual([]);
  await expectNotBlank(page, '#scene');
  await annotateRenderer(page, info);
  expect(errors).toEqual([]);
});

test('mobile Over-the-Knuckle: up = toward, right = your right @mobile', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  const { cdp, cx, cy } = await mobileFight(page, 'knuckle', false, info, 'm03-settings');
  await expectSwipes(page, cdp, cx, cy, 'knuckle', [[0, -SHORT, Dir.TOWARD], [0, SHORT, Dir.AWAY], [SHORT, 0, Dir.RIGHT], [-SHORT, 0, Dir.LEFT]]);
  await swipe(page, cdp, cx, cy + 60, 0, -LONG, 40, 4);
  await page.waitForTimeout(220);
  await evidence(page, info, 'm04-knuckle-lunge');
  await expectNotBlank(page, '#scene');
  expect(errors).toEqual([]);
});

test('mobile left-hand mode: Side Profile mirrors, left = toward @mobile', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  const { cdp, cx, cy } = await mobileFight(page, 'side', true, info);
  // horizontal is mirrored; vertical is not (up is still the far side = your LEFT)
  await expectSwipes(page, cdp, cx, cy, 'left-hand side', [[-SHORT, 0, Dir.TOWARD], [SHORT, 0, Dir.AWAY], [0, -SHORT, Dir.LEFT], [0, SHORT, Dir.RIGHT]]);
  await swipe(page, cdp, cx + 60, cy, -LONG, 0, 40, 4);
  await page.waitForTimeout(220);
  await evidence(page, info, 'm05-lefthand-side');
  await expectNotBlank(page, '#scene');
  expect(errors).toEqual([]);
});

test('mobile: a bout against the bot plays to the result screen with touch only @mobile', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  const cdp = await page.context().newCDPSession(page);
  await goHome(page, '/?seed=21');
  const vp = page.viewportSize()!;
  await startFight(page, { tap: true });
  await evidence(page, info, 'm10-fight-start');
  const cx = vp.width / 2, cy = vp.height * 0.55;
  let n = 0, shot = 0;
  while ((await st(page)).flow === 'fight') {
    const s = await st(page);
    const me = s.thumbs[0], them = s.thumbs[1];
    if (them.state === 'staggered' || them.state === 'parried' || s.events.slice(-3).includes('pinRingOn')) await tapAt(cdp, cx, cy);
    else if (Math.abs(me.y - them.y) > 450) await swipe(page, cdp, cx - 50, cy, 130, 0, 40, 4); // lunge
    else await swipe(page, cdp, cx, cy, n % 3 ? 47 : -47, 0, 120, 6);
    n++;
    await page.waitForTimeout(180);
    if ((shot === 0 && s.frame > 500) || (shot === 1 && s.frame > 1300)) await evidence(page, info, `m1${++shot}-midfight`);
  }
  await waitScreen(page, 'result', 30_000);
  await evidence(page, info, 'm19-result');
  await page.tap('[data-action=home]');
  await waitScreen(page, 'home');
  expect(errors).toEqual([]);
});

test('mobile landscape: HUD stays inside the viewport and the fight frames both thumbs @mobile', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 915, height: 412 });
  await goHome(page, '/?seed=5&fast');
  await evidence(page, info, 'm20-landscape-home');
  await startFight(page, { tap: true });
  await page.waitForTimeout(1500);
  for (const sel of ['#clock', '.gripbox[data-side="0"]', '.gripbox[data-side="1"]', '#pause-btn']) {
    const b = (await page.locator(sel).boundingBox())!;
    expect(b, sel).not.toBeNull();
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(915);
    expect(b.y + b.height).toBeLessThanOrEqual(412);
  }
  const pb = (await page.locator('#pause-btn').boundingBox())!;
  expect(Math.min(pb.width, pb.height)).toBeGreaterThanOrEqual(44);
  await evidence(page, info, 'm21-landscape-fight');
  await expectNotBlank(page, '#scene');
  expect(errors).toEqual([]);
});
