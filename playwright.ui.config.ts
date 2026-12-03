import { defineConfig } from '@playwright/test';

import critical from './playwright.config';

export default defineConfig({
  ...critical,
  testDir: './tests/browser-ui',
  testMatch: '**/*.spec.ts',
});
