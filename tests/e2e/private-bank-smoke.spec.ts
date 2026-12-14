import assert from 'node:assert/strict';

import { expect, test, type Locator } from '@playwright/test';

import { validateMemoryLedger } from '#/memory/ledger.ts';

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

if (process.env.QUESTION_MARKDOWN_PILOT === '1') {
  for (const offset of [0, 1, 2]) {
    test(
      'private Markdown pilot renders and grades record ' + (offset + 1),
      async ({ page, baseURL }) => {
        const record = readRecords('ccao')[offset];
        assert.ok(record, 'Missing private pilot record');
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.addInitScript(
          ({ id }) => {
            localStorage.setItem('ccprac.v1.lang', JSON.stringify('en'));
            localStorage.setItem('ccprac.v1.explanationLang', JSON.stringify('en'));
            localStorage.setItem(
              'ccprac.v1.ccao.learn',
              JSON.stringify({
                order: [id],
                idx: 0,
                ans: {},
                checked: {},
                shuffle: false,
                optionOrders: null,
              }),
            );

            function copied(text: string) {
              // Never put the copied content in DOM, storage or test output.
              document.documentElement.dataset.pilotCopied = String(text.trim().length > 0);
            }

            Object.defineProperty(navigator, 'clipboard', {
              configurable: true,
              value: {
                write: async (items: ClipboardItem[]) => {
                  copied(await (await items[0].getType('text/plain')).text());
                },
                writeText: async (text: string) => copied(text),
              },
            });
          },
          { id: record.id },
        );
        await page.goto(baseURL + 'ccao/learn/');
        const card = page.locator('#main-slot .qcard');
        const stem = card.locator('[data-surface-section="stem"]');
        await ready(stem);
        await expect(card.locator('[data-content-format="markdown"]')).toBeVisible();
        await expect(stem).toHaveAttribute('data-surface-language', 'en');
        await expect(card.locator('[data-surface-section="explanation"]')).toHaveCount(0);
        for (const choice of await card.locator('[data-surface-section="choice"]').all())
          await ready(choice);
        const overlay = stem.locator('[data-selection-overlay]');
        await overlay.dblclick({ position: { x: 10, y: 10 } });
        await expect(overlay.locator('[data-selection-active]').first()).toBeVisible();
        await page.keyboard.press('Escape');
        const copy = card.locator('[data-copy-section="question"]');
        await copy.click();
        await expect(copy).toHaveAttribute('data-copy-status', 'copied');
        await expect(page.locator('html')).toHaveAttribute('data-pilot-copied', 'true');

        await card.locator('#question-language-select').click();
        await page.getByRole('option', { name: 'Tiếng Việt', exact: true }).click();
        await expect(stem).toHaveAttribute('data-surface-language', 'vi');
        await ready(stem);
        for (const key of record.correctChoiceIds)
          await card.locator('[data-opt="' + key + '"]').click();
        await page.locator('#btn-check').click();
        await expect(card.locator('.feedback')).toHaveClass(/\bok\b/);
        const explanation = card.locator('[data-surface-section="explanation"]');
        await ready(explanation);
        await expect(explanation).toHaveAttribute('data-surface-language', 'en');
        await card.locator('#explanation-language-select').click();
        await page.getByRole('option', { name: 'Tiếng Việt', exact: true }).click();
        await expect(explanation).toHaveAttribute('data-surface-language', 'vi');
        await ready(explanation);
        const copyExplanation = card.locator('[data-copy-section="explanation"]');
        await copyExplanation.click();
        await expect(copyExplanation).toHaveAttribute('data-copy-status', 'copied');
        await page.setViewportSize({ width: 390, height: 844 });
        await ready(explanation);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      },
    );
  }
}
