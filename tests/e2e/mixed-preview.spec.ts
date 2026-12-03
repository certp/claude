import { expect, test, type Locator, type Page } from '@playwright/test';

import { syntheticQuestion } from '../../scripts/synthetic-records.ts';
import { memoryExportText, memoryImportText } from '../../src/backup/backup-service.ts';
import { validateMemoryLedger } from '../../src/memory/ledger.ts';

async function ready(surface: Locator) {
  await expect(surface).toHaveAttribute('data-surface-status', 'ready');
  await expect(surface).toHaveText('');
}

async function selectLanguage(page: Page, trigger: Locator, label: string) {
  await trigger.click();
  await page.getByRole('option', { name: label, exact: true }).click();
  await expect(trigger).toContainText(label);
}

test('mixed preview retains four real tracks and isolates Japanese fake progress', async ({
  page,
  baseURL,
}) => {
  const record = syntheticQuestion('synthetic', 0);
  await page.addInitScript((id) => {
    localStorage.setItem('ccprac.v1.lang', JSON.stringify('en'));
    if (!localStorage.getItem('ccprac.v1.lang.synthetic'))
      localStorage.setItem('ccprac.v1.lang.synthetic', JSON.stringify('ja'));
    localStorage.setItem('ccprac.v1.explanationLang.synthetic', JSON.stringify('ja'));
    if (!localStorage.getItem('ccprac.v1.synthetic.learn'))
      localStorage.setItem(
        'ccprac.v1.synthetic.learn',
        JSON.stringify({
          order: [id],
          idx: 0,
          ans: {},
          checked: {},
          shuffle: false,
          optionOrders: null,
        }),
      );
  }, record.id);
  await page.goto(baseURL!);
  await expect(page.locator('.cert-card')).toHaveCount(5);
  for (const id of ['ccaf', 'ccao', 'ccdf', 'ccap'])
    await expect(page.locator('[data-cert="' + id + '"]')).toBeVisible();
  await expect(page.locator('[data-cert="synthetic"]')).toContainText('TEST');
  await page.locator('[data-cert="synthetic"]').click();
  const card = page.locator('#main-slot .qcard');
  await ready(card.locator('[data-surface-section="stem"][data-surface-language="ja"]'));
  for (const key of record.correctChoiceIds) await card.locator('[data-opt="' + key + '"]').click();
  await page.locator('#btn-check').click();
  await expect(card.locator('.feedback')).toHaveClass(/\bok\b/);
  await ready(card.locator('[data-surface-section="explanation"][data-surface-language="ja"]'));
  await expect
    .poll(async () => {
      const raw = await page.evaluate(() => localStorage.getItem('ccprac.memory.v1'));
      if (!raw) return false;

      const events = validateMemoryLedger(JSON.parse(raw)).events;

      return (
        events.some((event) => event.cert === 'synthetic' && event.correct) &&
        events.every((event) => event.cert === 'synthetic')
      );
    })
    .toBe(true);
  await selectLanguage(page, card.locator('#question-language-select'), 'English + 日本語');
  await ready(card.locator('.question-translation[lang="ja"]'));
  await page.goto(baseURL + 'ccaf/learn/');
  await ready(card.locator('[data-surface-section="stem"][data-surface-language="en"]'));
  const trigger = card.locator('#question-language-select');
  await trigger.click();
  await expect(page.getByRole('option', { name: '日本語', exact: true })).toHaveCount(0);
  await expect(page.getByRole('option', { name: 'English + 日本語', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.goto(baseURL + 'synthetic/exam/');
  await expect(page.locator('#exam-language-select')).toContainText('English');
  await selectLanguage(page, page.locator('#exam-language-select'), '日本語');
  await page.locator('[data-exam-size="10"]').click();
  await page.locator('#btn-start').click();
  await ready(card.locator('[data-surface-section="stem"][data-surface-language="ja"]'));
  const session = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('ccprac.v1.synthetic.exam')!),
  );
  expect(session.ids.every((id: string) => id.startsWith('synthetic-synthetic-'))).toBe(true);
  expect(session.language).toBe('ja');
});

test('preview backup round-trips fake sessions and separate language settings', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
  const id = syntheticQuestion('synthetic', 0).id;
  storage.setItem('ccprac.v1.lang', '"en"');
  storage.setItem('ccprac.v1.lang.synthetic', '"bilingual:ja"');
  storage.setItem('ccprac.v1.explanationLang.synthetic', '"ja"');
  storage.setItem(
    'ccprac.v1.synthetic.learn',
    JSON.stringify({
      order: [id],
      idx: 0,
      ans: {},
      checked: {},
      shuffle: false,
      optionOrders: null,
    }),
  );
  const { text } = memoryExportText(storage);
  values.clear();
  memoryImportText(text, 'restore', storage);
  expect(storage.getItem('ccprac.v1.lang')).toBe('"en"');
  expect(storage.getItem('ccprac.v1.lang.synthetic')).toBe('"bilingual:ja"');
  expect(storage.getItem('ccprac.v1.explanationLang.synthetic')).toBe('"ja"');
  expect(JSON.parse(storage.getItem('ccprac.v1.synthetic.learn')!).order).toEqual([id]);
});
