// Drill: no direct path between the players and no TURN server. Two real browsers signal through the
// real Worker, but every ICE candidate is stripped, as if NAT made them all useless.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium, type Browser } from 'playwright';
import type { Miniflare } from 'miniflare';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Api } from './support.ts';
import { startWorker } from './worker.ts';

let mf: Miniflare;
let browser: Browser;
let js: string;
beforeAll(async () => {
  mf = await startWorker({ port: 0 });
  const entry = join(dirname(fileURLToPath(import.meta.url)), '../../../packages/net/src/index.ts');
  js = (await build({ entryPoints: [entry], bundle: true, write: false, format: 'iife', globalName: 'Net', target: 'es2022' })).outputFiles[0]!.text;
  browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
}, 60_000);
afterAll(async () => {
  await browser?.close();
  await mf?.dispose();
});

async function connect(page: import('playwright').Page, who: any, role: 'offerer' | 'answerer', strip: boolean) {
  return page.evaluate(
    async ([room, token, r, noPath]) => {
      const ws = new WebSocket(`${location.origin.replace('http', 'ws')}/room/${room}?token=${token}`);
      const got = new Map<string, string>();
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.t === 'sdp') got.set(m.kind, m.sdp);
      };
      await new Promise((ok) => (ws.onopen = ok));
      const t0 = performance.now();
      const result = await (globalThis as any).Net.connectPeer({
        role: r,
        iceServers: [],
        gatherTimeoutMs: 300,
        connectTimeoutMs: 4000,
        signaling: {
          sendSdp: (kind: string, sdp: string) =>
            ws.send(JSON.stringify({ t: 'sdp', kind, sdp: noPath ? sdp.replace(/a=candidate:.*\r\n/g, '') : sdp })),
          waitSdp: async (kind: string) => {
            while (!got.has(kind)) await new Promise((ok) => setTimeout(ok, 20));
            return got.get(kind);
          },
        },
      }).then(() => 'connected', (e: Error) => e.message);
      ws.close();
      return { result, ms: Math.round(performance.now() - t0) };
    },
    [who.room, who.token, role, strip] as const,
  );
}

it('fails with a clear error within the timeout on both sides, and the same room works once a path exists', async () => {
  const { host, guest } = await new Api(mf).friendRoom();
  const url = new URL('/health', await mf.ready).href;
  const pages = await Promise.all(
    [0, 1].map(async () => {
      const page = await (await browser.newContext()).newPage();
      await page.goto(url);
      await page.addScriptTag({ content: js });
      return page;
    }),
  );
  const both = (strip: boolean) => Promise.all([connect(pages[0]!, host, 'offerer', strip), connect(pages[1]!, guest, 'answerer', strip)]);
  for (const r of await both(true)) {
    expect(r.result).toBe('WebRTC connect timeout');
    expect(r.ms).toBeLessThan(5_000);
  }
  for (const r of await both(false)) expect(r.result).toBe('connected');
}, 30_000);
