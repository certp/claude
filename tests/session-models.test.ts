import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import type { ExamRunSession, LearnSession } from '#/catalog/types.ts';
import {
  changeExamDomains,
  changeExamSize,
  clearExamAnswer,
  toggleExamFlag,
} from '#/exam/exam-session-model.ts';
import { exitRetry, retryCurrentQuestion, retryWrong } from '#/learn/learning-round.ts';

test('learning retry and exit are immutable named transitions', () => {
  const initial: LearnSession = {
    shuffle: false,
    order: ['1', '2'],
    idx: 1,
    ans: { 1: ['A'], 2: ['B'] },
    checked: { 1: true, 2: true },
  };
  const snapshot = structuredClone(initial);
  const retry = retryWrong(initial, { 1: false, 2: true });
  assert.deepEqual(initial, snapshot);
  assert.deepEqual(retryWrong(initial, { 1: false, 2: true }), retry);
  assert.deepEqual(retry.order, ['1']);
  assert.deepEqual(retry.ans, { 2: ['B'] });
  assert.deepEqual(retry.checked, { 2: true });
  const resumed = exitRetry(retry);
  assert.deepEqual(resumed.order, initial.order);
  assert.equal(Object.hasOwn(resumed, 'fullOrder'), false);
  assert.deepEqual(JSON.parse(JSON.stringify(resumed)), resumed);
});

test('exam model guards phases and preserves original snapshots', () => {
  const intro = { phase: 'intro' as const, topic: 'old', size: '10' };
  assert.deepEqual(changeExamDomains(intro, ['d1']), {
    phase: 'intro',
    size: '10',
    domains: ['d1'],
  });
  assert.equal(clearExamAnswer(intro, '1'), null);
  assert.equal(toggleExamFlag(intro, '1'), null);
  const run: ExamRunSession = {
    phase: 'run',
    ids: ['1', '2'],
    idx: 0,
    start: 1,
    ans: { 1: ['A'], 2: ['B'] },
    flagged: ['1'],
  };
  const snapshot = structuredClone(run);
  assert.equal(changeExamSize(run, '20'), null);
  const cleared = clearExamAnswer(run, '1');
  assert.ok(cleared?.phase === 'run');
  assert.deepEqual(cleared.ans, { 2: ['B'] });
  assert.deepEqual(clearExamAnswer(run, '1'), cleared);
  assert.deepEqual(toggleExamFlag(run, '1'), { ...run, flagged: [] });
  assert.deepEqual(run, snapshot);
});

test('retrying the active incorrect question preserves the round and unrelated answers', () => {
  const before: LearnSession = {
    order: ['1', '2', '3'],
    idx: 1,
    ans: { 1: ['a'], 2: ['b'], 3: ['c'] },
    checked: { 1: true, 2: true, 3: true },
    shuffle: true,
    optionOrders: { 2: [1, 0] },
    memoryFilters: ['exam-risk'],
    examDeadline: 2000,
  };
  const next = retryCurrentQuestion(before, '2', false);
  assert.ok(next);
  assert.equal(next.idx, before.idx);
  assert.strictEqual(next.order, before.order);
  assert.strictEqual(next.optionOrders, before.optionOrders);
  assert.strictEqual(next.memoryFilters, before.memoryFilters);
  assert.deepEqual(next.ans, { '1': ['a'], '3': ['c'] });
  assert.deepEqual(next.checked, { '1': true, '3': true });
  assert.strictEqual(next.ans['1'], before.ans['1']);
  assert.equal(before.checked['2'], true);
  assert.equal(retryCurrentQuestion(before, '2', true), null);
  assert.equal(retryCurrentQuestion(before, '1', false), null);
  assert.equal(retryCurrentQuestion(next, '2', false), null);
});
