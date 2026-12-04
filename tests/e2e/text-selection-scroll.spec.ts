import { expect, test } from '@playwright/test';

import { firstLinePoint, seedSelectionRound } from './selection-fixture';

test('mouse wheel preserves active selection and committed highlight offscreen', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 800, height: 500 });
  await seedSelectionRound(page, false);
  await page.addInitScript(() => {
    let original: string | undefined;

    function record(text: string) {
      if (original === undefined) original = text;
      document.documentElement.dataset.scrollCopy = String(text === original && text.length > 0);
    }

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        write: async (items: ClipboardItem[]) =>
          record(await (await items[0].getType('text/plain')).text()),
        writeText: async (text: string) => record(text),
      },
    });
  });
  await page.goto(baseURL + 'ccaf/learn/');
  const card = page.locator('#main-slot .qcard');
  await expect(card).toHaveAttribute('data-reading-status', 'ready');
  const choice = card.locator('[data-opt]').first();
  const surface = choice.locator('[data-selection-overlay]').first();
  const active = surface.locator('[data-selection-active]');
  const saved = surface.locator('[data-selection-mark]');
  const toolbar = page.locator('[data-selection-toolbar]');
  const point = await firstLinePoint(surface);
  const bounds = (await surface.boundingBox())!;
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + Math.min(75, bounds.width - 5), bounds.y + 10, {
    steps: 5,
  });
  await page.mouse.up();
  await expect(active.first()).toBeVisible();
  await expect(toolbar).toBeVisible();
  const count = await active.count();
  const copy = toolbar.locator('[data-selection-copy]');
  await copy.click();
  await expect(page.locator('html')).toHaveAttribute('data-scroll-copy', 'true');
  await page.mouse.move(point.x, point.y);
  await page.mouse.wheel(0, -10000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(active).toHaveCount(count);
  await expect(active.first()).not.toBeInViewport();
  await expect(toolbar).toBeHidden();
  await firstLinePoint(surface);
  await expect(toolbar).toBeVisible();
  await expect(active).toHaveCount(count);
  await page.locator('html').evaluate((element) => element.removeAttribute('data-scroll-copy'));
  await copy.click();
  await expect(page.locator('html')).toHaveAttribute('data-scroll-copy', 'true');
  await toolbar.locator('[data-selection-highlight]').click();
  await expect(saved.first()).toBeVisible();
  const marks = await saved.count();
  await page.mouse.move(point.x, point.y);
  await page.mouse.wheel(0, -10000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(saved).toHaveCount(marks);
  await firstLinePoint(surface);
  await expect(saved.first()).toBeInViewport();
  await expect(toolbar).toHaveCount(0);
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
});
