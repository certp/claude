import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import type { ExamSession, LearnSession, QuestionBank } from '#/catalog/types.ts';
import { createSessionStore } from '#/core/session-store.ts';
import { createQuestionActions } from '#/practice/question-actions.ts';

const qs = [
  { id: '1', topic: 'd1', m: 1, o: [{ k: 'A' }, { k: 'B' }] },
  { id: '2', topic: 'd1', m: 2, o: [{ k: 'A' }, { k: 'B' }] },
];
const bank: QuestionBank = { cert: 'ccaf', qs, byId: Object.fromEntries(qs.map((q) => [q.id, q])) };

test('named learning actions operate on the latest snapshot and respect reveal and checked guards', () => {
  const initial: LearnSession = {
    order: ['1', '2'],
    idx: 0,
    shuffle: false,
    ans: { 1: ['A'] },
    checked: { 1: true },
  };
  const store = createSessionStore(
    () => initial,
    () => true,
  );
  store.initialize();
  const actions = createQuestionActions(bank, store.update);
  actions.selectAnswer('B');
  assert.equal(store.getSnapshot(), initial);
  assert.equal(actions.navigate(-1), false);
  assert.equal(actions.navigate(1), true);
  actions.selectAnswer('A');
  actions.selectAnswer('B');
  assert.deepEqual(store.getSnapshot()?.ans, { 1: ['A'], 2: ['A', 'B'] });
  const revealed = createQuestionActions(bank, store.update, true);
  revealed.selectAnswer('A');
  assert.deepEqual(store.getSnapshot()?.ans, { 1: ['A'], 2: ['A', 'B'] });
  assert.deepEqual(initial.ans, { 1: ['A'] });
});

test('exam question actions reject non-running phases', () => {
  const store = createSessionStore<ExamSession>(
    () => ({ phase: 'intro' }),
    () => true,
  );
  store.initialize();
  const actions = createQuestionActions(bank, store.update);
  assert.equal(actions.navigate(0), false);
  actions.selectAnswer('A');
  assert.deepEqual(store.getSnapshot(), { phase: 'intro' });
  store.update(() => ({ phase: 'run', ids: ['1', '2'], idx: 0, ans: {}, start: 1 }));
  assert.equal(actions.navigate(1), true);
  actions.selectAnswer('B');
  const current = store.getSnapshot();
  assert.ok(current?.phase === 'run');
  assert.deepEqual(current.ans, { 2: ['B'] });
});
