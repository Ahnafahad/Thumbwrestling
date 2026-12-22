// multiplayer-test: two isolated Chromium contexts play one Quick Match end to end against the
// real Worker on workerd (Miniflare on a localhost port): matchmaking → signaling → WebRTC
// DataChannel → rollback bout → both replays verified by the server.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium, type Browser } from 'playwright';
import type { Miniflare } from 'miniflare';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startWorker } from './worker.ts';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = 8787 + Math.floor(Math.random() * 500);
let mf: Miniflare;
let browser: Browser;
let clientJs: string;

beforeAll(async () => {
  mf = await startWorker({ port: PORT });
  const out = await build({ entryPoints: [join(here, 'e2e-client.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' });
  clientJs = out.outputFiles[0]!.text;
  browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
}, 60_000);
afterAll(async () => {
  await browser?.close();
  await mf?.dispose();
});

describe('two browsers, one online match', () => {
  it('both clients finish in sync and the server verifies the result', async () => {
    const players = await Promise.all(
      [0, 1].map(async () => {
        const ctx = await browser.newContext();
        const page = await ctx.newPage();
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(String(e)));
        await page.goto(`http://127.0.0.1:${PORT}/health`);
        await page.addScriptTag({ content: clientJs });
        return { ctx, page, errors };
      }),
    );
    const [a, b] = await Promise.all([
      players[0]!.page.evaluate(() => (globalThis as any).playOnline('bo1', 300, 4)),
      players[1]!.page.evaluate(() => (globalThis as any).playOnline('any', 350, 9)),
    ]);
    process.stderr.write(`\nE2E ${JSON.stringify(a)}\nE2E ${JSON.stringify(b)}\n`);
    expect(new Set([a.slot, b.slot])).toEqual(new Set([0, 1]));
    expect(a.fmt).toBe(1);
    expect(a.status).toBe('finished');
    expect(b.status).toBe('finished');
    expect(a.frames).toBe(b.frames);
    expect(a.checksum).toBe(b.checksum);
    expect(a.winner).toBe(b.winner);
    const verdicts = [a.verdict, b.verdict];
    expect(verdicts).toContainEqual({ status: 'pending' });
    expect(verdicts.find((v) => v.status !== 'pending')).toMatchObject({ status: 'verified', winner: a.winner });
    for (const p of players) expect(p.errors).toEqual([]);
    for (const p of players) await p.ctx.close();
  }, 60_000);
});
