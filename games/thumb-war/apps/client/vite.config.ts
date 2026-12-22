import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { pwa } from './src/platform/pwa/vitePlugin';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
// Needed only once a model or KTX2 texture is loaded (src/platform/assets/parsers.ts).
const LAZY_THREE = /examples\/jsm\/(loaders\/|libs\/|utils\/SkeletonUtils|utils\/WorkerPool|math\/ColorSpaces)/;

export default defineConfig(({ mode, command }) => ({
  base: './',
  // Compile-time flags: `if (__TEST_HOOKS__)` blocks are removed from production bundles.
  define: {
    __TEST_HOOKS__: JSON.stringify(mode === 'test'),
    __PWA__: JSON.stringify(command === 'build'),
    __APP_VERSION__: JSON.stringify(process.env.TW_VERSION ?? version),
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    rollupOptions: { output: { manualChunks: (id) => (id.includes('node_modules/three') && !LAZY_THREE.test(id) ? 'three' : undefined) } },
  },
  plugins: [pwa()],
  preview: { port: 4173, strictPort: true },
}));
