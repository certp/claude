import { expect, test } from '@playwright/test';

import { firstLinePoint, seedSelectionRound } from './selection-fixture';

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

test('touch taps keep ordinary answer and deselect behavior without a selection mode', async ({
  page,
  baseURL,
}) => {
  await seedSelectionRound(page, true);
  await page.goto(baseURL + 'ccaf/learn/');
  await expect(page.locator('#main-slot .qcard')).toHaveAttribute('data-reading-status', 'ready');
  const choice = page.locator('#main-slot [data-opt]').first();
  const text = choice.locator('[data-selection-overlay]').first();
  const toolbar = page.locator('[data-selection-toolbar]');
  await expect(text).toBeVisible();
  await text.tap({ position: { x: 8, y: 8 } });
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  await expect(toolbar).toHaveCount(0);
  await text.tap({ position: { x: 8, y: 8 } });
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  await expect(toolbar).toHaveCount(0);
});

test('native browser touch sequences distinguish long press, handle drag and scrolling', async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CDP touch injection is Chromium-only');
  await seedSelectionRound(page, false);
  await page.goto(baseURL + 'ccaf/learn/');
  await expect(page.locator('#main-slot .qcard')).toHaveAttribute('data-reading-status', 'ready');
  const choice = page.locator('#main-slot [data-opt]').first();
  const text = choice.locator('[data-selection-overlay]').first();
  const toolbar = page.locator('[data-selection-toolbar]');
  await firstLinePoint(text);
  const cdp = await page.context().newCDPSession(page);

  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 0 }],
    });

  const bounds = (await text.boundingBox())!;
  const x = bounds.x + 12;
  const y = bounds.y + 10;
  await touch('touchStart', x, y);
  await expect(toolbar).toBeVisible();
  await touch('touchEnd');
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  const handle = text.locator('[data-selection-handle="end"]');
  await expect(text.locator('[data-selection-handle]')).toHaveCount(2);
  await expect(handle).toBeVisible();
  const mark = (await handle.boundingBox())!;
  await touch('touchStart', mark.x + mark.width / 2, mark.y + mark.height / 2);
  const destination = Math.min(bounds.x + bounds.width - 5, x + 65);
  for (let step = 1; step <= 4; step++)
    await touch(
      'touchMove',
      mark.x + mark.width / 2 + ((destination - mark.x - mark.width / 2) * step) / 4,
      y,
    );
  await touch('touchEnd');
  await expect(toolbar).toBeVisible();
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  const selected = text.locator('[data-selection-active]');
  await expect(selected.first()).toBeVisible();
  const count = await selected.count();

  async function swipeText() {
    await firstLinePoint(text);
    const swipe = (await text.boundingBox())!;
    const before = await page.evaluate(() => window.scrollY);
    const direction = await page.evaluate(() =>
      window.scrollY < document.documentElement.scrollHeight - innerHeight - 140 ? -1 : 1,
    );
    await touch('touchStart', swipe.x + 15, swipe.y + 10);
    for (let step = 1; step <= 5; step++)
      await touch('touchMove', swipe.x + 15, swipe.y + 10 + direction * step * 25);
    await touch('touchEnd');
    await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(before);
    await expect(choice).toHaveAttribute('aria-pressed', 'false');
    await firstLinePoint(text);
  }

  // The swipe must not clear the active range before the user marks it.
  await swipeText();
  await expect(selected).toHaveCount(count);
  const highlight = toolbar.locator('[data-selection-highlight]');
  await expect(highlight).toBeVisible();
  await highlight.tap();
  const saved = text.locator('[data-selection-mark]');
  await expect(saved.first()).toBeVisible();
  const marks = await saved.count();
  await expect(toolbar).toHaveCount(0);

  // A committed highlight also survives a second native touch swipe.
  await swipeText();
  await expect(saved).toHaveCount(marks);
  await expect(toolbar).toHaveCount(0);
  // A mouse on the same touch-capable device must not produce touch handles.
  await firstLinePoint(text);
  const mouseBounds = (await text.boundingBox())!;
  await page.mouse.move(mouseBounds.x + 5, mouseBounds.y + 10);
  await page.mouse.down();
  await page.mouse.move(mouseBounds.x + Math.min(65, mouseBounds.width - 5), mouseBounds.y + 10, {
    steps: 5,
  });
  await page.mouse.up();
  await expect(toolbar).toBeVisible();
  await expect(text.locator('[data-selection-handle]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(toolbar).toHaveCount(0);
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  await expect(saved).toHaveCount(marks);
  await cdp.detach();
});
