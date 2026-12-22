// Full vs-AI matches on the real sim (packages/sim) against all four packages/bots personalities,
// played with real input: keyboard on desktop, CDP touch on a phone. A scripted player reads the
// screen state (window.__GAME__, test builds only) and decides like a simple human would: close in,
// lunge in range, tap when the pin ring lights, time the kick-out on the HUD arc.
import { expect, test, type CDPSession, type Page, type TestInfo } from '@playwright/test';
import { collectErrors, evidence, expectNotBlank, gameState, waitForGame } from './harness';

type Thumb = { x: number; y: number; state: string; grip: number; pinRing: boolean };
type State = {
  flow: string; screen: string | null; frame: number; result: number; opponent: string;
  pin: null | { pinner: number; arc: number; sweet: [number, number]; beat: number };
  thumbs: [Thumb, Thumb];
  match: { format: number; wins: [number, number]; bouts: { winner: number; endReason: number }[]; over: boolean; winner: number };
  tally: Record<string, number>;
};
type Act = 'none' | 'toward' | 'lunge' | 'away' | 'left' | 'right' | 'action';
const BOTS = ['coach', 'hustler', 'lightning', 'professor'] as const;

const st = (page: Page) => gameState<State>(page);
const waitScreen = (page: Page, screen: string, timeout = 30_000) =>
  page.waitForFunction((s) => (window as any).__GAME__?.getState().screen === s, screen, { timeout });

/** The scripted human. P1's base is at world −y, so "toward" is +y and its own right is world +x. */
function decide(s: State, n: number): Act {
  const [me, them] = s.thumbs;
  if (me.state === 'pinned' && s.pin) {
    // aim a little early: input reaches the sim a poll interval later
    const lead = 0.12;
    return s.pin.arc >= s.pin.sweet[0] - lead && s.pin.arc <= s.pin.sweet[1] - 0.02 ? 'action' : 'none';
  }
  if (them.pinRing) return 'action';
  if (me.state !== 'neutral') return 'none';
  const gap = them.y - me.y, lat = them.x - me.x;
  if (Math.abs(lat) > 150) return lat > 0 ? 'right' : 'left';
  if (me.grip < 20 && n % 4) return 'none'; // breathe (Grip regen needs idle frames)
  if (gap > 640) return 'toward';
  if (gap > 330) return n % 3 === 2 ? 'toward' : 'lunge';
  return n % 5 === 4 ? 'away' : 'toward';
}

// Side Profile (default camera, D7): right = toward, left = away, up = far side (your LEFT), down = near side (your RIGHT).
const KEYS: Record<Exclude<Act, 'none'>, string> = { toward: 'ArrowRight', lunge: 'Shift+ArrowRight', away: 'ArrowLeft', left: 'ArrowUp', right: 'ArrowDown', action: 'Space' };

async function swipe(cdp: CDPSession, x0: number, y0: number, dx: number, dy: number, ms: number, steps: number) {
  const t0 = Date.now() / 1000;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }], timestamp: t0 });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (dx * i) / steps, y: y0 + (dy * i) / steps, id: 1 }], timestamp: t0 + (ms * i) / steps / 1000 });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: t0 + (ms + 8) / 1000 });
}

type Driver = (a: Exclude<Act, 'none'>) => Promise<void>;
const keyboardDriver = (page: Page): Driver => (a) => page.keyboard.press(KEYS[a]);
async function touchDriver(page: Page): Promise<Driver> {
  const cdp = await page.context().newCDPSession(page);
  const vp = page.viewportSize()!;
  const cx = vp.width / 2, cy = vp.height * 0.55;
  const S = 47, L = 130; // ≈ 8 mm half, 22 mm full on a 412 px phone
  return async (a) => {
    if (a === 'action') { // real-finger tap, timestamped (see swipe)
      const t0 = Date.now() / 1000;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }], timestamp: t0 });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: t0 + 0.06 });
      return;
    }
    if (a === 'lunge') return swipe(cdp, cx - 60, cy, L, 0, 40, 4);
    const [dx, dy] = a === 'toward' ? [S, 0] : a === 'away' ? [-S, 0] : a === 'left' ? [0, -S] : [0, S];
    return swipe(cdp, cx, cy, dx, dy, 120, 6);
  };
}

async function playMatch(page: Page, info: TestInfo, drive: Driver, opts: { bot: string; format: 1 | 3; tap: boolean; tag: string }) {
  const click = (sel: string) => (opts.tap ? page.tap(sel) : page.click(sel));
  await click('[data-action=vsai]');
  await waitScreen(page, 'vsai');
  await click(`#vsai-opponent button[data-value=${opts.bot}]`);
  await click(`#vsai-format button[data-value="${opts.format}"]`);
  await expect(page.locator('#opp-card')).toContainText(opts.bot === 'coach' ? 'Coach' : opts.bot.slice(1));
  await click('[data-action=start-ai]');
  // chant intro → fight
  await page.waitForFunction(() => (window as any).__GAME__.getState().flow === 'intro', undefined, { timeout: 10_000 });
  await page.waitForTimeout(900);
  await evidence(page, info, `${opts.tag}-01-intro`);
  await page.waitForFunction(() => (window as any).__GAME__.getState().flow === 'fight', undefined, { timeout: 15_000 });
  expect((await st(page)).opponent).toBe(opts.bot);

  let n = 0, shotMid = false, shotPin = false, flicked = -1;
  for (;;) {
    const s = await st(page);
    if (s.flow === 'result') break;
    // the kick-out prompt never outlives the bout (seen once over a "THEY TAKE IT!" banner)
    if (s.flow === 'boutEnd') await expect(page.locator('#kickout')).toBeHidden();
    if (s.flow === 'fight') {
      let a = decide(s, n++);
      if (a === 'action' && s.thumbs[0].state === 'pinned') {
        if (flicked === s.frame) a = 'none';
        else if (s.pin && flicked > s.frame - 40) a = 'none'; // one flick per pin
        else flicked = s.frame;
      }
      if (a !== 'none') await drive(a);
      if (!shotMid && s.frame > 420) { await evidence(page, info, `${opts.tag}-02-midfight`); shotMid = true; }
      if (!shotPin && s.pin) { await evidence(page, info, `${opts.tag}-03-pin`); shotPin = true; }
    }
    await page.waitForTimeout(90);
  }
  await waitScreen(page, 'result');
  await evidence(page, info, `${opts.tag}-04-result`);
  const end = await st(page);
  const m = end.match;
  expect(m.over).toBe(true);
  expect(m.format).toBe(opts.format);
  const need = opts.format === 1 ? 1 : 2;
  if (m.winner === 0 || m.winner === 1) expect(m.wins[m.winner] >= need || m.bouts.length === (opts.format === 1 ? 1 : 5)).toBe(true);
  expect(m.bouts.length).toBeLessThanOrEqual(opts.format === 1 ? 1 : 5);
  const title = m.winner === 0 ? 'You win!' : m.winner === 1 ? 'Defeat' : 'Draw';
  await expect(page.locator('.result-title')).toHaveText(title);
  // a strong bot can win in a few seconds (one whiffed Lunge → pin), so only require real play and a real ending
  expect(end.tally.moveStart ?? 0).toBeGreaterThanOrEqual(2);
  expect(end.tally.boutEnd ?? 0).toBe(m.bouts.length);
  info.annotations.push({ type: `${opts.tag} match`, description: JSON.stringify({ bot: opts.bot, format: opts.format, wins: m.wins, winner: m.winner, bouts: m.bouts.map((b) => [b.winner, b.endReason]), tally: end.tally }) });
  return end;
}

// ---------------------------------------------------------------- desktop, keyboard

for (const [i, bot] of BOTS.entries()) {
  test(`keyboard: full Bo1 vs ${bot}, then rematch`, async ({ page }, info) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await page.goto(`/?seed=${31 + i}&low`);
    await waitForGame(page, 30_000);
    await waitScreen(page, 'home');
    await playMatch(page, info, keyboardDriver(page), { bot, format: 1, tap: false, tag: `kb-${bot}` });
    await expectNotBlank(page, '#scene');
    await page.click('[data-action=rematch]');
    await page.waitForFunction(() => ['intro', 'fight'].includes((window as any).__GAME__.getState().flow));
    const s = await st(page);
    expect(s.match.wins).toEqual([0, 0]);
    expect(s.opponent).toBe(bot);
    expect(errors).toEqual([]);
  });
}

test('keyboard: full Best-of-3 vs the Professor (multi-bout loop, Grit carry-over)', async ({ page }, info) => {
  test.setTimeout(330_000);
  const errors = collectErrors(page);
  await page.goto('/?seed=77&low');
  await waitForGame(page, 30_000);
  await waitScreen(page, 'home');
  const end = await playMatch(page, info, keyboardDriver(page), { bot: 'professor', format: 3, tap: false, tag: 'kb-bo3' });
  expect(end.match.bouts.length).toBeGreaterThanOrEqual(2);
  await expect(page.locator('.result-detail')).toContainText('Best of 3');
  await page.click('[data-action=home]');
  await waitScreen(page, 'home');
  expect(errors).toEqual([]);
});

// ---------------------------------------------------------------- mobile, real touch

for (const [i, bot] of BOTS.entries()) {
  test(`touch: full Bo1 vs ${bot} @mobile`, async ({ page }, info) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await page.goto(`/?seed=${51 + i}`);
    await waitForGame(page, 30_000);
    await waitScreen(page, 'home');
    await playMatch(page, info, await touchDriver(page), { bot, format: 1, tap: true, tag: `touch-${bot}` });
    await expectNotBlank(page, '#scene');
    await page.tap('[data-action=home]');
    await waitScreen(page, 'home');
    expect(errors).toEqual([]);
  });
}
