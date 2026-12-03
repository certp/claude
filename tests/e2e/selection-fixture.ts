import type { Page } from '@playwright/test';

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
}
