import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/sim/test/**/*.test.ts', 'packages/bots/test/**/*.test.ts', 'tools/*/test/**/*.test.ts', 'tests/golden/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
});
