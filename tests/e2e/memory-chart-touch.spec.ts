import { test, expect } from '@playwright/test';

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

test('memory charts keep tooltips without a gray touch cursor on mobile', async ({
  page,
  baseURL,
}) => {
  await page.goto(baseURL + 'ccaf/learn/');
  await page.locator('#memory-overview').click();
  const dialog = page.getByRole('dialog', { name: 'Thống kê ghi nhớ' });
  const chart = dialog.locator('[data-chart="chart-memory-distribution"]');
  const plot = chart.locator('.recharts-surface');
  await expect(plot).toBeVisible();
  await plot.scrollIntoViewIfNeeded();
  await plot.tap();
  await expect(chart.locator('.recharts-tooltip-cursor')).toHaveCount(0);
  const tapHighlight = await chart.evaluate((element) =>
    getComputedStyle(element).getPropertyValue('-webkit-tap-highlight-color'),
  );
  if (tapHighlight) expect(tapHighlight).toBe('rgba(0, 0, 0, 0)');
  await plot.hover();
  await expect(chart.locator('.recharts-tooltip-wrapper')).toBeVisible();
  await expect(chart.locator('.recharts-tooltip-cursor')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 844 });
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});
