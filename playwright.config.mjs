import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list']],
  expect: { timeout: 6000, toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' } },
  snapshotPathTemplate: '{testDir}/snapshots/{arg}-{projectName}-{platform}{ext}',
  use: { baseURL: 'http://127.0.0.1:8766', viewport: { width: 1280, height: 800 }, trace: 'retain-on-failure', actionTimeout: 6000 },
  webServer: { command: 'python3 -m http.server 8766 --bind 127.0.0.1', url: 'http://127.0.0.1:8766/', reuseExistingServer: true, stdout: 'ignore', stderr: 'ignore' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 } } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } } },
  ],
});
