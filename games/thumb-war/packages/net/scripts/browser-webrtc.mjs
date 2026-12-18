// Real WebRTC check: two RTCPeerConnections in headless Chromium, a full mock bout over the
// unordered/unreliable DataChannel. Usage: npm run test:browser -w @thumb-war/net
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = await build({ entryPoints: [join(root, 'test/browser-webrtc-entry.ts')], bundle: true, write: false, format: 'iife', target: 'es2022' });
const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.setContent('<!doctype html><title>webrtc</title>');
  await page.addScriptTag({ content: out.outputFiles[0].text });
  const r = await page.evaluate(() => globalThis.runWebRtcBout(300));
  console.log(JSON.stringify(r));
  const ok = r.statusA === 'finished' && r.statusB === 'finished' && r.same && r.checksumA === r.checksumB && r.compared > 0 && r.ordered === false && r.maxRetransmits === 0 && errors.length === 0;
  if (!ok) { console.error('FAIL', errors); process.exit(1); }
  console.log('PASS: real WebRTC DataChannel bout finished in sync');
} finally {
  await browser.close();
}
