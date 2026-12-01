import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { i18n } from '../src/core/i18n';
import { isDisplayLanguage, normalizeLanguage } from '../src/core/language';

test('only English and Vietnamese are display languages; legacy preferences normalize', () => {
  assert.equal(normalizeLanguage('both'), 'vi');
  assert.equal(normalizeLanguage('vi'), 'vi');
  assert.equal(normalizeLanguage('en'), 'en');
  assert.equal(normalizeLanguage(null), 'en');
  assert.equal(normalizeLanguage('invalid'), 'en');
  assert.equal(isDisplayLanguage('both'), false);
  assert.equal(isDisplayLanguage('en'), true);
  assert.equal(isDisplayLanguage('vi'), true);
});

test('i18next resolves localized resources using a single selected locale', async () => {
  await i18n.changeLanguage('vi');
  assert.equal(i18n.t('missingExplanation'), 'Chưa có lời giải bằng ngôn ngữ này.');
  await i18n.changeLanguage('en');
  assert.equal(i18n.t('missingExplanation'), 'No explanation available in this language.');
});
