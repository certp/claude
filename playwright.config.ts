import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

import { questionSource, SOURCE_FILE } from './scripts/question-source.ts';

const base = process.env.APP_BASE || '/';
const synthetic = process.env.QUESTION_BANK_SOURCE === 'synthetic';
const port = synthetic ? 4174 : 4173;
const url = 'http://127.0.0.1:' + port + base;
if (synthetic) {
  questionSource();
  assert.equal(readFileSync('dist/' + SOURCE_FILE, 'utf8'), 'synthetic\n');
}
const diagnostics = synthetic;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: synthetic
    ? '**/*.spec.ts'
    : ['**/private-bank-smoke.spec.ts', '**/protected-content-parity.spec.ts'],
  testIgnore: synthetic ? '**/private-bank-smoke.spec.ts' : [],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['./tests/e2e/timing-reporter.ts']] : [['list']],
  use: {
    baseURL: url,
    trace: diagnostics ? 'retain-on-failure' : 'off',
    screenshot: diagnostics ? 'only-on-failure' : 'off',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
    video: diagnostics && process.env.E2E_VIDEO === '1' ? 'retain-on-failure' : 'off',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'node tests/e2e/server.ts',
    env: { PORT: String(port) },
    url,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
