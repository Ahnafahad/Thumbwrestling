import { defineConfig, devices } from '@playwright/test';

// Platform tests: offline, updates, context loss, quality, lifecycle, assets. They serve their own
// builds (tests/e2e/build.ts), because they must swap versions and take the server down.
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: '../../reports/platform/artifacts',
  globalSetup: './tests/e2e/build.ts',
  timeout: 180_000,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: '../../reports/platform/results.json' }]],
  use: { ...devices['Pixel 7'], trace: 'off', screenshot: 'only-on-failure' },
});
