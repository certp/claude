import assert from 'node:assert/strict';

import questionIds from 'virtual:question-ids';
import { test } from 'vite-plus/test';

import { loadSourceQuestionBank, QUESTION_COUNTS } from '../src/catalog/question-bank';
import type { CertId } from '../src/catalog/types';
import { emptyMemoryLedger } from '../src/memory/ledger';
import { memorySummary } from '../src/memory/memory-summary';
import { buildMemoryIndex } from '../src/memory/statistics';

test('home virtual question IDs match the actual lazy-loaded banks', async () => {
  for (const cert of Object.keys(QUESTION_COUNTS) as CertId[]) {
    const bank = await loadSourceQuestionBank(cert);
    assert.deepEqual(
      questionIds[cert],
      bank.qs.map((question) => question.id),
    );
  }
});

test('home coverage counts distinct existing questions across learning and exams', () => {
  const now = 1700000000000;
  const index = buildMemoryIndex({
    ...emptyMemoryLedger(),
    events: [
      { id: '1', cert: 'ccaf', questionId: 'a', at: now, correct: true, mode: 'learn' },
      { id: '2', cert: 'ccaf', questionId: 'a', at: now + 1, correct: true, mode: 'exam' },
      { id: '3', cert: 'ccaf', questionId: 'b', at: now, correct: false, mode: 'exam' },
      { id: '4', cert: 'ccaf', questionId: 'removed', at: now, correct: true, mode: 'learn' },
      { id: '5', cert: 'ccao', questionId: 'c', at: now, correct: true, mode: 'learn' },
    ],
  });
  assert.deepEqual(memorySummary(index, 'ccaf', ['a', 'b', 'c'], now + 1), {
    total: 3,
    learned: 2,
    ready: 0,
    deadline: undefined,
    percent: 0,
  });
});

test('home readiness uses the deadline, falls back when expired and decays with time', () => {
  const minute = 60_000;
  const now = 1700000000000;
  const index = buildMemoryIndex({
    ...emptyMemoryLedger(),
    events: [40, 30, 0].map((minutes, i) => ({
      id: String(i),
      cert: 'ccaf',
      questionId: 'a',
      at: now - minutes * minute,
      correct: true,
      mode: 'learn',
    })),
  });
  const ids = ['a', 'b'];
  assert.equal(memorySummary(index, 'ccaf', ids, now).percent, 50);
  assert.equal(memorySummary(index, 'ccaf', ids, now, now + minute).percent, 50);
  assert.equal(memorySummary(index, 'ccaf', ids, now, now + 3 * 24 * 60 * minute).percent, 0);
  assert.equal(memorySummary(index, 'ccaf', ids, now, now - 1).percent, 50);
  const later = memorySummary(index, 'ccaf', ids, now + 3 * 24 * 60 * minute);
  assert.equal(later.percent, 0);
  assert.equal(later.learned, 1);
});
