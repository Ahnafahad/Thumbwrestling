// Vite plugin: after a build, lists the output, emits sw.js with a versioned precache, and checks the
// download budgets (bible §15.1, ART_DIRECTION §12) and that test instrumentation did not leak.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { build, type Plugin, type ResolvedConfig } from 'vite';
import type { AssetEntry } from '../assets/manifest';
import { ASSETS } from '../assets/manifest.gen';
import type { PrecacheEntry } from './swCore';

const KB = 1024;
export const DOWNLOAD_BUDGET = { totalGz: 4 * KB * KB, jsGz: 350 * KB };
const TEST_ONLY = ['__GAME__', '__TW_PERF__'];

/** The KTX2 transcoder is 250 KB gz: only precached when an offline asset needs it. */
const OFFLINE_KTX2 = Object.values<AssetEntry>(ASSETS.assets).some((e) => e.load !== 'lazy' && (e.kind === 'model' ? e.needsKtx2 : e.kind === 'texture' && e.format === 'ktx2'));

/** Files a player needs offline. `a/lazy/` and fallback audio are cached when first used instead. */
export function shouldPrecache(file: string, ktx2 = OFFLINE_KTX2): boolean {
  if (!ktx2 && /^assets\/(KTX2Loader|basis_transcoder)-/.test(file)) return false;
  return !(/\.(map|woff)$/.test(file) || file === 'sw.js' || file.startsWith('a/lazy/') || /\.fallback\.\w+$/.test(file) || /^[_.]/.test(file));
}

export const contentRev = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex').slice(0, 16);

export function scan(dir: string): { file: string; bytes: Buffer }[] {
  return (fs.readdirSync(dir, { recursive: true, withFileTypes: true }))
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath, e.name))
    .map((p) => ({ file: path.relative(dir, p).split(path.sep).join('/'), bytes: fs.readFileSync(p) }))
    .sort((a, b) => (a.file < b.file ? -1 : 1));
}

export function precacheList(files: { file: string; bytes: Buffer }[]): { version: string; entries: PrecacheEntry[] } {
  // index.html is listed as './': hosts redirect /index.html to / and that is what players open.
  const entries = files.filter((f) => shouldPrecache(f.file)).map((f) => ({ url: f.file === 'index.html' ? './' : f.file, rev: contentRev(f.bytes) }));
  return { version: contentRev(Buffer.from(JSON.stringify(entries))), entries };
}

export function pwa(): Plugin {
  let config: ResolvedConfig;
  let failed = false;
  return {
    name: 'thumb-war-pwa',
    apply: 'build',
    configResolved(c) { config = c; },
    buildEnd(err) { failed = !!err; },
    async closeBundle() {
      if (failed) return;
      const outDir = path.resolve(config.root, config.build.outDir);
      fs.rmSync(path.join(outDir, 'sw.js'), { force: true });
      const files = scan(outDir);
      const { version, entries } = precacheList(files);
      await build({
        configFile: false,
        logLevel: 'warn',
        root: config.root,
        publicDir: false,
        define: { __SW_VERSION__: JSON.stringify(version), __SW_PRECACHE__: JSON.stringify(entries) },
        build: {
          outDir, emptyOutDir: false, target: 'es2022', copyPublicDir: false,
          rollupOptions: { input: path.join(import.meta.dirname, 'sw'), output: { format: 'iife', entryFileNames: 'sw.js' } },
        },
      });

      const gz = (f: { bytes: Buffer }) => gzipSync(f.bytes).length;
      const pre = files.filter((f) => shouldPrecache(f.file));
      const total = pre.reduce((n, f) => n + gz(f), 0);
      const js = pre.filter((f) => /\.js$/.test(f.file) && !/(^|\/)three-/.test(f.file)).reduce((n, f) => n + gz(f), 0);
      config.logger.info(`pwa: v-${version}, ${entries.length} files precached, ${(total / KB).toFixed(0)} KB gz (budget ${DOWNLOAD_BUDGET.totalGz / KB}), game JS ${(js / KB).toFixed(0)} KB gz (budget ${DOWNLOAD_BUDGET.jsGz / KB})`);
      if (total > DOWNLOAD_BUDGET.totalGz) throw new Error('initial download is over budget');
      if (js > DOWNLOAD_BUDGET.jsGz) throw new Error('game JS is over budget');
      if (config.mode !== 'test') {
        for (const f of scan(outDir)) {
          const leak = /\.(js|html)$/.test(f.file) && TEST_ONLY.find((m) => f.bytes.includes(m));
          if (leak) throw new Error(`test-only code (${leak}) in production file ${f.file}`);
        }
      }
    },
  };
}
