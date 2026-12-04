import { expect, test } from '@playwright/test';

import { seedSelectionRound } from './selection-fixture';

test('protected text can be selected, copied and highlighted without changing answers', async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        write: async (items: ClipboardItem[]) => {
          const text = await (await items[0].getType('text/plain')).text();
          document.documentElement.dataset.selectionLength = String(text.length);
        },
        writeText: async (text: string) => {
          document.documentElement.dataset.selectionLength = String(text.length);
        },
      },
    });
  });
  await seedSelectionRound(page, true);
  await page.goto(baseURL + 'ccaf/learn/');
  await expect(page.locator('#main-slot .qcard')).toHaveAttribute('data-reading-status', 'ready');
  const card = page.locator('#main-slot .qcard');
  const overlay = card.locator('[data-surface-section="stem"] [data-selection-overlay]').first();
  await overlay.scrollIntoViewIfNeeded();
  await overlay.focus();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(overlay.locator('[data-selection-active]').first()).toBeVisible();
  await expect(card.locator('[data-selection-handle]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  const rect = (await overlay.boundingBox())!;
  await page.mouse.move(rect.x + 5, rect.y + 10);
  await page.mouse.down();
  await page.mouse.move(rect.x + Math.min(100, rect.width - 5), rect.y + 10, { steps: 5 });
  await page.mouse.up();
  const toolbar = page.locator('[data-selection-toolbar]');
  await expect(toolbar).toBeVisible();
  await expect(card.locator('[data-selection-handle]')).toHaveCount(0);
  await toolbar.locator('[data-selection-copy]').click();
  await expect(page.locator('html')).toHaveAttribute('data-selection-length', /^[1-9]\d*$/);
  await toolbar.locator('[data-selection-highlight]').click();
  await expect(toolbar).toHaveCount(0);
  await expect(overlay.locator('[data-selection-mark]').first()).toBeVisible();
  await expect(card.locator('[data-surface-section="stem"]').first()).toHaveText('');
  const choice = card.locator('[data-opt]').first();
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  await expect(card.locator('[data-choice-selection-mode]')).toHaveCount(0);
  const choiceText = choice.locator('[data-selection-overlay]').first();
  await choiceText.scrollIntoViewIfNeeded();
  const choiceRect = (await choiceText.boundingBox())!;
  await page.mouse.move(choiceRect.x + 5, choiceRect.y + 10);
  await page.mouse.down();
  await page.mouse.move(choiceRect.x + Math.min(65, choiceRect.width - 5), choiceRect.y + 10, {
    steps: 5,
  });
  await page.mouse.up();
  await expect(toolbar).toBeVisible();
  await expect(card.locator('[data-selection-handle]')).toHaveCount(0);
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  await toolbar.locator('[data-selection-copy]').click();
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  await toolbar.locator('[data-selection-highlight]').click();
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  await choiceText.click({ position: { x: 8, y: 8 } });
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  await choiceText.click({ position: { x: 8, y: 8 } });
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  await choice.focus();
  await choice.press('Space');
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  for (const option of await card.locator('[data-opt]').all()) {
    if (await page.locator('#btn-check').isEnabled()) break;
    if ((await option.getAttribute('aria-pressed')) !== 'true') await option.click();
  }
  await page.locator('#btn-check').click();
  await expect(choice).toBeDisabled();
  await choiceText.scrollIntoViewIfNeeded();
  const lockedRect = (await choiceText.boundingBox())!;
  await page.mouse.move(lockedRect.x + 5, lockedRect.y + 10);
  await page.mouse.down();
  await page.mouse.move(lockedRect.x + Math.min(65, lockedRect.width - 5), lockedRect.y + 10, {
    steps: 5,
  });
  await page.mouse.up();
  await expect(toolbar).toBeVisible();
  await expect(card.locator('[data-selection-handle]')).toHaveCount(0);
  await expect(choice).toBeDisabled();
  await toolbar.locator('[data-selection-copy]').click();
  await expect(choice).toBeDisabled();
});
