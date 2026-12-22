import type { Page } from '@playwright/test';
import { gameState, waitForGame, waitForState } from '../../../../tests/e2e/harness';

export type PlatformState = {
  version: string; tier: string; bootTier: string; auto: boolean; scale: number; pixelRatio: number; bloom: boolean; limited: boolean; shadowMap: number;
  signals: { gpu?: string }; contextLost: boolean; losses: number; update: string | null; card: string | null; overlay: boolean;
  viewport: { orientation: string }; changes: { tier: string; scale: number }[];
};
type GameState = { flow: string; screen: string | null; frame: number; ticks: number; droppedMs: number; settings: { reducedMotion: boolean } };

export const game = (page: Page) => gameState<GameState>(page);
export const plat = (page: Page): Promise<PlatformState> => page.evaluate(() => (window as any).__GAME__.platform.state());
export const call = (page: Page, fn: string, ...args: unknown[]): Promise<any> => page.evaluate(([f, a]) => (window as any).__GAME__.platform[f as string](...(a as unknown[])), [fn, args] as const);

export async function home(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await waitForGame(page, 60_000);
  await waitForState(page, 'screen', 'home', 60_000);
}
export async function fight(page: Page): Promise<void> {
  await page.tap('[data-action=vsai]');
  await page.tap('[data-action=start-ai]');
  await waitForState(page, 'flow', 'fight', 30_000);
}
export async function quit(page: Page): Promise<void> {
  if ((await game(page)).flow === 'fight') await page.tap('#pause-btn');
  await page.tap('[data-action=quit]');
  await waitForState(page, 'screen', 'home');
}
/** Resolves when this page is controlled by a worker, so its build is fully cached. */
export const offlineReady = (page: Page) => page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 60_000 });
