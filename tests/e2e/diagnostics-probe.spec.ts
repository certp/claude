import { expect, test } from '@playwright/test';

test('controlled synthetic diagnostics failure', async ({ page, baseURL }) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await expect(page.locator('[data-surface-section="stem"]')).toHaveAttribute(
    'data-surface-status',
    'ready',
  );
  console.log('SYNTHETIC_DIAGNOSTICS_PROBE_READY');
  throw new Error('SYNTHETIC_DIAGNOSTICS_EXPECTED_FAILURE');
});
