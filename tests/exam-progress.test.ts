import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import type { ExamRunSession, Question, QuestionBank } from '../src/catalog/types';
import { examProgress } from '../src/exam/exam-session';

const questions: Question[] = [
  {
    id: '1',
    topic: 'd1',
    q: 'Single',
    m: 1,
    a: ['a'],
    o: [
      { k: 'a', h: 'A' },
      { k: 'b', h: 'B' },
    ],
  },
  {
    id: '2',
    topic: 'd1',
    q: 'Multiple',
    m: 2,
    a: ['a', 'b'],
    o: [
      { k: 'a', h: 'A' },
      { k: 'b', h: 'B' },
    ],
  },
  { id: '3', topic: 'd1', q: 'Unanswered', m: 1, a: ['a'], o: [{ k: 'a', h: 'A' }] },
];
const bank: QuestionBank = {
  cert: 'ccaf',
  qs: questions,
  byId: Object.fromEntries(questions.map((q) => [q.id, q])),
};
const session: ExamRunSession = {
  phase: 'run',
  ids: ['1', '2', '3'],
  idx: 0,
  start: 0,
  ans: { 1: ['b'], 2: ['a'] },
  flagged: ['2'],
};

test('exam progress distinguishes complete, partial and empty answers without revealing correctness', () => {
  const progress = examProgress(bank, session);
  assert.equal(progress.answered, 1);
  assert.equal(progress.partial, 1);
  assert.equal(progress.left, 2);
  assert.deepEqual(
    progress.items.map((item) => item.cls),
    ['done', 'partial', ''],
  );
  assert.equal(progress.items[1].flagged, true);
  const completed = examProgress(bank, { ...session, ans: { ...session.ans, 2: ['a', 'b'] } });
  assert.equal(completed.answered, 2);
  assert.equal(completed.partial, 0);
  assert.equal(completed.left, 1);
  const cleared = examProgress(bank, { ...session, ans: {} });
  assert.equal(cleared.answered, 0);
  assert.equal(cleared.left, 3);
});
