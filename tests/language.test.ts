import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { i18n } from '../src/core/i18n';
import {
  EXPLANATION_LANGUAGE_KEY,
  examLanguage,
  isStudyLanguage,
  normalizeStudyLanguage,
  isDisplayLanguage,
  isExplanationPreference,
  resolveExplanationLanguage,
  normalizeLanguage,
  QUESTION_LANGUAGE_KEY,
  UI_LANGUAGE_KEY,
  bilingualLocale,
  bilingualStudyLanguage,
  DISPLAY_LOCALES,
  UI_LOCALES,
  normalizeUiLanguage,
  TRANSLATION_LOCALES,
} from '../src/core/language';
import en from '../src/core/locales/en.json';
import vi from '../src/core/locales/vi.json';

test('available content languages and legacy preferences normalize', () => {
  assert.equal(normalizeLanguage('both'), 'vi');
  assert.equal(normalizeLanguage('vi'), 'vi');
  assert.equal(normalizeLanguage('en'), 'en');
  assert.equal(normalizeLanguage(null), 'vi');
  assert.equal(normalizeLanguage('invalid'), 'vi');
  assert.equal(isDisplayLanguage('both'), false);
  assert.equal(isDisplayLanguage('en'), true);
  assert.equal(isDisplayLanguage('vi'), true);
});

test('i18next resolves localized resources using a single selected locale', async () => {
  await i18n.changeLanguage('vi');
  assert.equal(
    i18n.t('missingExplanation'),
    'Chưa có lời giải bằng ngôn ngữ này. Bạn vẫn có thể xem đáp án ở trên.',
  );
  await i18n.changeLanguage('en');
  assert.equal(
    i18n.t('missingExplanation'),
    'No explanation available in this language. The answer remains visible above.',
  );
});

test('UI locale catalogs have exactly the same nonempty keys and interpolation parameters', () => {
  assert.deepEqual(Object.keys(en).sort(), Object.keys(vi).sort());
  for (const key of Object.keys(en) as (keyof typeof en)[]) {
    assert.ok(en[key].trim() && vi[key].trim(), 'Missing translation: ' + key);

    const parameters = (value: string) =>
      [...value.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((match) => match[1]).sort();

    assert.deepEqual(parameters(en[key]), parameters(vi[key]), 'Interpolation mismatch: ' + key);
  }
});

test('question and interface language have distinct storage keys', () => {
  assert.equal(QUESTION_LANGUAGE_KEY, 'ccprac.v1.lang');
  assert.notEqual(QUESTION_LANGUAGE_KEY, UI_LANGUAGE_KEY);
});

test('explanation language follows the interface by default or uses an independent override', () => {
  assert.notEqual(EXPLANATION_LANGUAGE_KEY, QUESTION_LANGUAGE_KEY);
  assert.notEqual(EXPLANATION_LANGUAGE_KEY, UI_LANGUAGE_KEY);
  assert.equal(resolveExplanationLanguage(null, 'vi'), 'vi');
  assert.equal(resolveExplanationLanguage('auto', 'en'), 'en');
  assert.equal(resolveExplanationLanguage('vi', 'en'), 'vi');
  assert.equal(resolveExplanationLanguage('en', 'vi'), 'en');
  assert.equal(isExplanationPreference('both'), false);
  assert.equal(isExplanationPreference('auto'), true);
});

test('explicit bilingual study mode is distinct from legacy both and active exam locales', () => {
  assert.equal(normalizeStudyLanguage('both'), 'vi');
  assert.equal(normalizeStudyLanguage('bilingual'), 'bilingual');
  assert.equal(isStudyLanguage('bilingual'), true);
  assert.equal(isDisplayLanguage('bilingual'), false);
  assert.equal(isExplanationPreference('bilingual'), false);
  assert.equal(examLanguage('bilingual'), 'en');
});

test('available study choices encode the selected translation without changing legacy preferences', () => {
  const synthetic =
    process.env.QUESTION_BANK_SOURCE === 'synthetic' ||
    process.env.QUESTION_BANK_SOURCE === 'preview';
  assert.deepEqual(UI_LOCALES, ['en', 'vi']);
  assert.equal(normalizeUiLanguage('ja'), 'vi');
  assert.deepEqual(DISPLAY_LOCALES, synthetic ? ['en', 'vi', 'ja'] : ['en', 'vi']);
  assert.deepEqual(TRANSLATION_LOCALES, synthetic ? ['vi', 'ja'] : ['vi']);
  assert.equal(bilingualStudyLanguage('vi'), 'bilingual');
  assert.equal(bilingualLocale('bilingual'), 'vi');
  assert.equal(bilingualLocale('bilingual:vi'), 'vi');
  assert.equal(normalizeStudyLanguage('bilingual:vi'), 'bilingual');
  assert.equal(examLanguage('bilingual:vi'), 'en');
  assert.equal(bilingualLocale('en'), undefined);
  assert.equal(isStudyLanguage('bilingual:ja'), synthetic);
});
