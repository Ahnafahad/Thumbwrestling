import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';

// WebKit is not preinstalled in the cloud container; CI installs it (`npx playwright install --with-deps webkit`).
const browsersPath = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '';
const hasWebkit = process.env.CI === 'true' || (browsersPath !== '' && fs.existsSync(browsersPath) && fs.readdirSync(browsersPath).some((d) => d.startsWith('webkit')));

export default defineConfig({
  testDir: 'tests/browser',
  reporter: [['list']],
  use: { trace: 'off' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    ...(hasWebkit ? [{ name: 'webkit', use: { ...devices['Desktop Safari'] } }] : []),
  ],
});
