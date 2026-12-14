import assert from 'node:assert/strict';
import { test } from 'node:test';

import { validateMigrationCandidate } from './migrate-html.ts';
import { validateRecordCandidate } from './validate-candidate.ts';

// Hand-authored synthetic multilingual migration. No converter is invoked.
const original = {
  id: 'synthetic-migration',
  domain: 'd1',
  choiceIds: ['A', 'B'],
  correctChoiceIds: ['B'],
  qualityFlags: ['synthetic'],
  questions: {
    en: {
      stem: '<p>Read <strong>each</strong> label.</p><p>Choose one.</p>',
      choices: { A: '<p>Skip.</p>', B: '<p>Check.</p>' },
    },
    vi: {
      stem: '<p>Đọc <strong>từng</strong> nhãn.</p><p>Chọn một.</p>',
      choices: { A: '<p>Bỏ qua.</p>', B: '<p>Kiểm tra.</p>' },
    },
  },
  explanations: {
    en: { html: '<p>Choose [[choice:B]].</p>', tip: { text: 'Read first.' } },
    ja: { tip: { text: '確認する。' } },
  },
};
const candidate = {
  ...original,
  questions: {
    en: { stem: 'Read **each** label.\n\nChoose one.', choices: { A: 'Skip.', B: 'Check.' } },
    vi: {
      stem: 'Đọc **từng** nhãn.\n\nChọn một.',
      choices: { A: 'Bỏ qua.', B: 'Kiểm tra.' },
    },
  },
  explanations: {
    en: { markdown: 'Choose [[choice:B]].', tip: { text: 'Read first.' } },
    ja: { tip: { text: '確認する。' } },
  },
};

test('accept independently authored Markdown with exact metadata and sparse locales', () => {
  assert.deepEqual(validateRecordCandidate(original, candidate), {
    passed: true,
    fields: 7,
    accepted: 7,
  });
});

test('candidate validation rejects changed content and unsafe Markdown', () => {
  for (const markdown of ['Read a label.', 'Read each label.', '<p>Read each label.</p>'])
    assert.equal(
      validateMigrationCandidate('<p>Read <strong>each</strong> label.</p>', markdown).accepted,
      false,
    );
});

test('whole-record validation rejects key, order, locale, tip, and reference drift', () => {
  for (const changed of [
    { ...candidate, correctChoiceIds: ['A'] },
    { ...candidate, choiceIds: ['B', 'A'] },
    { ...candidate, questions: { en: candidate.questions.en } },
    { ...candidate, explanations: { en: candidate.explanations.en } },
    {
      ...candidate,
      explanations: {
        ...candidate.explanations,
        en: { ...candidate.explanations.en, markdown: 'Choose [[choice:A]].' },
      },
    },
    {
      ...candidate,
      explanations: {
        ...candidate.explanations,
        en: { ...candidate.explanations.en, tip: { text: 'Changed.' } },
      },
    },
  ])
    assert.equal(validateRecordCandidate(original, changed).passed, false);
});
