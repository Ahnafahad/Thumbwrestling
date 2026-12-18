import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: './', // works on GitHub Pages sub-paths and itch.io
  // Compile-time flag: `if (__TEST_HOOKS__)` blocks are removed from production bundles.
  define: { __TEST_HOOKS__: JSON.stringify(mode === 'test') },
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
  preview: { port: 4172, strictPort: true },
}));
