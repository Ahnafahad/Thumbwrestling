import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __TEST_HOOKS__: 'false', __PWA__: 'false', __APP_VERSION__: '"unit"' },
  test: { include: ['src/platform/tests/unit/**/*.test.ts'], environment: 'node' },
});
