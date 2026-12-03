import { defineConfig, devices } from '@playwright/test';

const base = process.env.APP_BASE || '/';
const url = 'http://127.0.0.1:4173' + base;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['./tests/e2e/timing-reporter.ts']] : [['list']],
  use: {
    baseURL: url,
    trace: process.env.CI ? 'off' : 'retain-on-failure',
    screenshot: process.env.CI ? 'off' : 'only-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
    video: !process.env.CI && process.env.E2E_VIDEO === '1' ? 'retain-on-failure' : 'off',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'node tests/e2e/server.ts',
    url,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
