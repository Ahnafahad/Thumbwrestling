import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'browser-test',
  outputDir: '../../test-results/lab',
  reporter: [['list']],
  use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 }, baseURL: 'http://127.0.0.1:4181', trace: 'off' },
  webServer: { command: 'node src/cli.ts inspect --port 4181', cwd: import.meta.dirname, url: 'http://127.0.0.1:4181/', reuseExistingServer: false },
});
