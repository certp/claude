import type { Locator, Page } from '@playwright/test';

import { readAuditQuestions } from '../source-bank';

export async function seedSelectionRound(page: Page, multi: boolean) {
  const questions = readAuditQuestions('ccaf');
  const question = multi
    ? questions.find((item) => item.m > 1 && item.e)
    : questions.find((item) => item.m === 1 && item.q.length > 500 && item.e);
  if (!question) throw new Error('Selection test fixture unavailable');
  await page.addInitScript((id) => {
    localStorage.setItem(
      'ccprac.v1.ccaf.learn',
      JSON.stringify({
        order: [id],
        idx: 0,
        ans: {},
        checked: {},
        topic: '',
        memoryFilter: 'all',
        shuffle: false,
        optionOrders: null,
      }),
    );
  }, question.id);

  return question;
}

// The first line must be visible and clear of sticky headers/footers, even when
// a long surface is taller than the viewport or belongs to a disabled answer.
export async function firstLinePoint(surface: Locator) {
  await surface.waitFor({ state: 'visible' });
  await surface.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + rect.top - innerHeight / 2, behavior: 'instant' });
  });
  const rect = (await surface.boundingBox())!;

  return { x: rect.x + 3, y: rect.y + 10 };
}
