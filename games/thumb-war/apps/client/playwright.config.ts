import { defineConfig, devices } from '@playwright/test';

const PORT = 4273;
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'reports/playtest-artifacts',
  timeout: 180_000,
  workers: 1, // software WebGL is CPU-bound; parallel browsers starve each other
  retries: process.env.CI ? 1 : 0,
  // the retry is for diagnosis only (a second trace and screenshots): a test that passes only on retry fails the run
  failOnFlakyTests: !!process.env.CI,
  reporter: [['list'], ['json', { outputFile: 'reports/playtest-results.json' }], ['html', { outputFolder: 'reports/playtest-html', open: 'never' }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'off', screenshot: 'only-on-failure' },
  // Serves the *test* build (with window.__GAME__). Production `dist/` never has hooks.
  webServer: {
    command: `npx vite preview --outDir dist-test --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, grepInvert: /@mobile/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
});
