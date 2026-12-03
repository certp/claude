import assert from 'node:assert/strict';
import { availableParallelism } from 'node:os';

import { defineConfig, devices } from '@playwright/test';

import {
  assertQuestionBuild,
  assertSyntheticAggregates,
  questionSource,
} from './scripts/question-source.ts';

const base = process.env.APP_BASE || '/';
const source = questionSource();
const synthetic = source === 'synthetic';
const smoke = process.env.E2E_SMOKE === '1';
const probe = process.env.E2E_DIAGNOSTICS_PROBE === '1';
assert.ok(!probe || (synthetic && !smoke), 'Diagnostics probe requires synthetic mode');
const port = synthetic ? 4174 : 4173;
const url = 'http://127.0.0.1:' + port + base;
assertQuestionBuild('dist', source);
if (synthetic) assertSyntheticAggregates(undefined, true);
const diagnostics = synthetic;
const ciWorkers = Number(process.env.PLAYWRIGHT_CI_WORKERS || Math.min(2, availableParallelism()));
assert.ok(Number.isSafeInteger(ciWorkers) && ciWorkers > 0, 'Invalid PLAYWRIGHT_CI_WORKERS');

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: probe
    ? '**/diagnostics-probe.spec.ts'
    : smoke
      ? '**/private-bank-smoke.spec.ts'
      : synthetic
        ? '**/*.spec.ts'
        : ['**/private-bank-smoke.spec.ts', '**/protected-content-parity.spec.ts'],
  testIgnore:
    probe || smoke
      ? []
      : ['**/diagnostics-probe.spec.ts', ...(synthetic ? ['**/private-bank-smoke.spec.ts'] : [])],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? ciWorkers : undefined,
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
