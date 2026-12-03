import { expect, test } from '@playwright/test';

test('copy current question and revealed explanation without inserting protected text in DOM', async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        write: async (items: ClipboardItem[]) => {
          const blob = await items[0].getType('text/plain');
          const text = await blob.text();
          document.documentElement.dataset.copyLength = String(text.length);
        },
        writeText: async (text: string) => {
          document.documentElement.dataset.copyLength = String(text.length);
        },
      },
    });
  });
  await page.goto(baseURL + 'ccaf/learn/');
  const card = page.locator('#main-slot .qcard');
  const copyQuestion = card.locator('[data-copy-section="question"]');
  const copyExplanation = card.locator('[data-copy-section="explanation"]');
  await expect(copyQuestion).toBeVisible();
  await expect(copyExplanation).toHaveCount(0);
  await copyQuestion.click();
  await expect(copyQuestion).toHaveAttribute('data-copy-status', 'copied');
  await expect(page.locator('html')).toHaveAttribute('data-copy-length', /^[1-9]\d*$/);
  const check = page.locator('#btn-check');
  for (const choice of await card.locator('[data-opt]').all()) {
    await choice.click();
    if (await check.isEnabled()) break;
  }
  await check.click();
  await expect(copyExplanation).toBeVisible();
  await copyExplanation.click();
  await expect(copyExplanation).toHaveAttribute('data-copy-status', 'copied');
  await expect(card.locator('.why [aria-live="polite"]')).toHaveText(/.+/);
  await expect(card.locator('.why').getByRole('status')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-copy-length', /^[1-9]\d*$/);
  await expect(card.locator('[data-surface-status="loading"]')).toHaveCount(0);
  for (const surface of await card.locator('[data-surface-section]').all())
    await expect(surface).toHaveText('');
});
