import { test, expect } from '@playwright/test';

import { readRecords } from '../source-bank.ts';

test('home cards are single links and memory coverage is independent of saved rounds', async ({
  page,
  baseURL,
}) => {
  await page.goto(baseURL);
  const card = page.locator('[data-cert="ccaf"]');
  await expect(card).toHaveRole('link');
  await expect(card.locator('a, button')).toHaveCount(0);
  await expect(card).toContainText('0/283 câu đã học');
  await page.evaluate((questionId) => {
    const now = Date.now();
    const events = [
      { id: '1', cert: 'ccaf', questionId, at: now, correct: true, mode: 'exam' },
      { id: '2', cert: 'ccaf', questionId, at: now, correct: true, mode: 'learn' },
      { id: '3', cert: 'ccaf', questionId: 'removed', at: now, correct: true, mode: 'learn' },
    ];
    localStorage.setItem(
      'ccprac.memory.v1',
      JSON.stringify({ schema: 'claude-cert-practice-memory', version: 1, events }),
    );
    localStorage.setItem(
      'ccprac.v1.ccaf.learn',
      JSON.stringify({ order: [], checked: {}, examDeadline: now + 60_000 }),
    );
    window.dispatchEvent(new Event('ccprac:storage-change'));
  }, readRecords('ccaf')[0].id);
  await expect(card).toContainText('1/283 câu đã học');
  await expect(card.getByRole('progressbar')).toHaveAttribute('aria-label', 'Sẵn sàng tại giờ thi');
  await page.evaluate(() => {
    localStorage.removeItem('ccprac.v1.ccaf.learn');
    window.dispatchEvent(new Event('ccprac:storage-change'));
  });
  await expect(card).toContainText('1/283 câu đã học');
  await expect(card.getByRole('progressbar')).toHaveAttribute('aria-label', 'Nhớ tốt hiện tại');
  await card.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/ccaf\/learn\/?$/);
  await expect(page.locator('#main-slot .qcard')).toBeVisible();
});
