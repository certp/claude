import { expect, test } from '@playwright/test';

test('prompts for a new deployment and reloads only on request', async ({ page }) => {
  const version = '0.2.0+12345678-1234-4234-8234-123456789abc';
  const request = /\/version\.txt(?:\?|$)/;
  await page.route(request, (route) => route.fulfill({ contentType: 'text/plain', body: version }));
  await page.goto('./');
  await expect(page.getByText('Có phiên bản mới')).toBeVisible();
  expect(new URL(page.url()).searchParams.has('_build')).toBe(false);
  await page.unroute(request);
  await page.getByRole('button', { name: 'Tải lại trang', exact: true }).click();
  await expect(page).toHaveURL(/\?_build=/);
  await expect(page.getByText('Có phiên bản mới')).toHaveCount(0);
});
