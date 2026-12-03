import { expect, test } from '@playwright/test';

test('controlled synthetic diagnostics failure', async ({ page, baseURL }) => {
  // Exercise the diagnostics transport on a real synthetic page without a live canvas worker.
  // Protected rendering is covered by the dedicated browser regression suite.
  await page.goto(baseURL);
  await expect(page.locator('[data-cert="ccaf"]')).toHaveRole('link');
  console.log('SYNTHETIC_DIAGNOSTICS_PROBE_READY');
  throw new Error('SYNTHETIC_DIAGNOSTICS_EXPECTED_FAILURE');
});
