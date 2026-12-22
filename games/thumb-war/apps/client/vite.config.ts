import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: './',
  // Compile-time flag: `if (__TEST_HOOKS__)` blocks are removed from production bundles.
  define: { __TEST_HOOKS__: JSON.stringify(mode === 'test') },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    rollupOptions: { output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) } },
  },
  preview: { port: 4173, strictPort: true },
}));
