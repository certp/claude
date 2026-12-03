import assert from 'node:assert/strict';

import { expect, test, type Locator } from '@playwright/test';

import { existsSync, readdirSync } from 'node:fs';

import { validateMemoryLedger } from '../../src/memory/ledger.ts';
import { readRecords } from '../source-bank.ts';

async function ready(surface: Locator) {
  await expect(surface).toHaveAttribute('data-surface-status', 'ready');
  await expect(surface).toHaveText('');
  await expect
    .poll(() =>
      surface.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
        const context = canvas.getContext('2d');
        if (!context || !canvas.width || !canvas.height) return false;
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) return true;

        return false;
      }),
    )
    .toBe(true);
}

for (const cert of ['ccaf', 'ccao', 'ccdf', 'ccap']) {
  test(
    cert + ' real encrypted bank renders and grades a known answer',
    async ({ page, baseURL }) => {
      const record = readRecords(cert).find(
        (question) => question.explanations.vi?.html || question.explanations.en?.html,
      );
      assert.ok(record, 'Expected a record with an available explanation');
      const locale = record.explanations.vi?.html ? 'vi' : 'en';
      await page.addInitScript(
        ({ cert, id, locale }) => {
          localStorage.setItem('ccprac.v1.explanationLang', JSON.stringify(locale));
          localStorage.setItem('ccprac.v1.lang', JSON.stringify(locale));
          const key = 'ccprac.v1.' + cert + '.learn';
          if (localStorage.getItem(key)) return;
          localStorage.setItem(
            key,
            JSON.stringify({
              order: [id],
              idx: 0,
              ans: {},
              checked: {},
              topic: '',
              shuffle: false,
              optionOrders: null,
            }),
          );
        },
        { cert, id: record.id, locale },
      );
      const workers: string[] = [];
      page.on('worker', (worker) => workers.push(worker.url()));
      await page.goto(baseURL + cert + '/learn/');
      const card = page.locator('#main-slot .qcard');
      await ready(card.locator('[data-surface-section="stem"]'));
      expect(workers.some((url) => url.includes('question-bank.worker'))).toBe(true);
      await expect(card.locator('[data-surface-section="explanation"]')).toHaveCount(0);
      for (const choice of await card.locator('[data-surface-section="choice"]').all()) {
        await ready(choice);
      }
      for (const key of record.correctChoiceIds) {
        await card.locator('[data-opt="' + key + '"]').click();
      }
      await page.locator('#btn-check').click();
      await expect(card.locator('.feedback')).toHaveClass(/\bok\b/);
      await ready(card.locator('[data-surface-section="explanation"]'));
      await expect
        .poll(async () => {
          const stored = await page.evaluate(() => localStorage.getItem('ccprac.memory.v1'));
          if (!stored) return false;

          return validateMemoryLedger(JSON.parse(stored)).events.some(
            (event) => event.cert === cert && event.questionId === record.id && event.correct,
          );
        })
        .toBe(true);
    },
  );
}

test('real encrypted exam grades one correct answer and renders review', async ({
  page,
  baseURL,
}) => {
  const records = readRecords('ccaf');
  const byId = new Map(records.map((record) => [record.id, record]));
  await page.goto(baseURL + 'ccaf/exam/');
  await page.locator('[data-exam-size="10"]').click();
  await page.locator('#btn-start').click();
  const card = page.locator('#main-slot .qcard');
  await ready(card.locator('[data-surface-section="stem"]'));
  const session = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('ccprac.v1.ccaf.exam')!),
  );
  const record = byId.get(session.ids[session.idx]);
  assert.ok(record, 'Expected current record in the real inventory');
  await expect(card.locator('[data-surface-section="explanation"]')).toHaveCount(0);
  for (const key of record.correctChoiceIds) {
    await card.locator('[data-opt="' + key + '"]').click();
  }
  await page.locator('#btn-submit').click();
  await page.locator('#modal-root [data-x="1"]').click();
  await expect(page.locator('#btn-retake')).toBeVisible();
  const result = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('ccprac.v1.ccaf.exam')!),
  );
  expect(result.correct).toBe(1);
  await page.locator('#btn-review-all').click();
  const review = page.locator('#exam-review .qcard');
  await ready(review.locator('[data-surface-section="stem"]'));
  await expect(review.locator('[data-opt]').first()).toBeDisabled();
});

test('real build has exactly four banks and does not expose the preview-only route', async ({
  page,
  baseURL,
}) => {
  test.skip(process.env.QUESTION_BANK_SOURCE === 'synthetic');
  assert.equal(existsSync('dist/synthetic'), false);
  assert.ok(readdirSync('dist/banks').every((name) => !name.startsWith('synthetic-')));
  await page.goto(baseURL!);
  await expect(page.locator('.cert-card')).toHaveCount(4);
  await expect(page.locator('[data-cert="synthetic"]')).toHaveCount(0);
  await page.goto(baseURL + 'synthetic/learn/');
  await expect(page.locator('#main-slot .qcard')).toHaveCount(0);
});
