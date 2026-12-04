import { expect, test } from '@playwright/test';

import { formatQuestionStem } from '#/catalog/question-format.ts';

import { nativeFirstWord } from './native-selection-reference';
import { firstLinePoint, seedSelectionRound } from './selection-fixture';

test('mouse double-click selects exactly one word and preserves normal answer clicks', async ({
  page,
  baseURL,
}) => {
  test.skip(process.env.QUESTION_BANK_SOURCE !== 'synthetic');
  const fixture = await seedSelectionRound(page, true);
  if (!fixture.id.startsWith('synthetic-'))
    throw new Error('Expected a synthetic selection fixture');
  const stemWord = await nativeFirstWord(page, formatQuestionStem(fixture.q));
  const choiceWord = await nativeFirstWord(page, fixture.o[0].h);
  const expected = [stemWord.text, choiceWord.text];
  await page.addInitScript((words) => {
    localStorage.setItem('ccprac.v1.lang', JSON.stringify('en'));
    let index = 0;

    function record(text: string) {
      document.documentElement.dataset.wordCopy = String(text === words[index++]);
    }

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        write: async (items: ClipboardItem[]) =>
          record(await (await items[0].getType('text/plain')).text()),
        writeText: async (text: string) => record(text),
      },
    });
  }, expected);
  await page.goto(baseURL + 'ccaf/learn/');
  const card = page.locator('#main-slot .qcard');
  await expect(card).toHaveAttribute('data-reading-status', 'ready');
  const stem = card.locator('[data-surface-section="stem"] [data-selection-overlay]').first();
  const choice = card.locator('[data-opt]').first();
  const choiceText = choice.locator('[data-selection-overlay]').first();
  const toolbar = page.locator('[data-selection-toolbar]');
  for (const surface of [stem, choiceText]) {
    const point = await firstLinePoint(surface);
    await page.mouse.dblclick(point.x, point.y);
    await expect(surface.locator('[data-selection-active]').first()).toBeVisible();
    await expect(toolbar).toBeVisible();
    await expect(card.locator('[data-selection-handle]')).toHaveCount(0);
    if (surface === stem) await expect(choice).toHaveAttribute('aria-pressed', 'false');
    await page.locator('html').evaluate((element) => element.removeAttribute('data-word-copy'));
    await toolbar.locator('[data-selection-copy]').click();
    await expect(page.locator('html')).toHaveAttribute('data-word-copy', 'true');
    await expect(surface).toHaveText('');
    await toolbar.locator('[data-selection-highlight]').click();
    await expect(surface.locator('[data-selection-mark]').first()).toBeVisible();
    await expect(toolbar).toHaveCount(0);
  }
  // Double-click on an active answer can also activate the ordinary answer
  // control; do not delay or undo its click in order to select a word.
  if ((await choice.getAttribute('aria-pressed')) === 'true') await choice.locator('.mark').click();
  const single = await firstLinePoint(choiceText);
  await page.mouse.click(single.x, single.y);
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  const selectedPoint = await firstLinePoint(choiceText);
  await page.mouse.dblclick(selectedPoint.x, selectedPoint.y);
  await expect(toolbar).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toolbar).toHaveCount(0);
  if ((await choice.getAttribute('aria-pressed')) === 'true') await choice.locator('.mark').click();
  await expect(choice).toHaveAttribute('aria-pressed', 'false');
  await choice.locator('.mark').click();
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  for (const option of await card.locator('[data-opt]').all()) {
    if (await page.locator('#btn-check').isEnabled()) break;
    if ((await option.getAttribute('aria-pressed')) !== 'true')
      await option.locator('.mark').click();
  }
  await page.locator('#btn-check').click();
  await expect(choice).toBeDisabled();
  const locked = await firstLinePoint(choiceText);
  await page.mouse.dblclick(locked.x, locked.y);
  await expect(toolbar).toBeVisible();
  await expect(choice).toBeDisabled();
  const explanation = card
    .locator('[data-surface-section="explanation"] [data-selection-overlay]')
    .first();
  const explanationPoint = await firstLinePoint(explanation);
  await page.mouse.dblclick(explanationPoint.x, explanationPoint.y);
  await expect(explanation.locator('[data-selection-active]').first()).toBeVisible();
  await expect(toolbar).toBeVisible();
  await expect(choice).toBeDisabled();
});

test('three or more rapid mouse clicks select the whole source paragraph', async ({
  page,
  baseURL,
}) => {
  test.skip(process.env.QUESTION_BANK_SOURCE !== 'synthetic');
  const fixture = await seedSelectionRound(page, true);
  if (!fixture.id.startsWith('synthetic-'))
    throw new Error('Expected a synthetic selection fixture');
  const expected = await page.evaluate((html) => {
    const parsed = new DOMParser().parseFromString(html, 'text/html');

    return parsed.body.textContent ?? '';
  }, fixture.o[0].h);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript((paragraph) => {
    localStorage.setItem('ccprac.v1.lang', JSON.stringify('en'));

    function record(text: string) {
      document.documentElement.dataset.paragraphCopy = String(text === paragraph);
    }

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        write: async (items: ClipboardItem[]) =>
          record(await (await items[0].getType('text/plain')).text()),
        writeText: async (text: string) => record(text),
      },
    });
  }, expected);
  await page.goto(baseURL + 'ccaf/learn/');
  const card = page.locator('#main-slot .qcard');
  await expect(card).toHaveAttribute('data-reading-status', 'ready');
  const choice = card.locator('[data-opt]').first();
  const surface = choice.locator('[data-selection-overlay]').first();
  const toolbar = page.locator('[data-selection-toolbar]');
  const active = surface.locator('[data-selection-active]');
  for (const clickCount of [3, 4]) {
    const point = await firstLinePoint(surface);
    await page.mouse.click(point.x, point.y, { clickCount });
    await expect(active.first()).toBeVisible();
    await expect(toolbar).toBeVisible();
    await expect(card.locator('[data-selection-handle]')).toHaveCount(0);
    await page
      .locator('html')
      .evaluate((element) => element.removeAttribute('data-paragraph-copy'));
    await toolbar.locator('[data-selection-copy]').click();
    await expect(page.locator('html')).toHaveAttribute('data-paragraph-copy', 'true');
    await expect(surface).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(toolbar).toHaveCount(0);
    await expect(active).toHaveCount(0);
  }
});
