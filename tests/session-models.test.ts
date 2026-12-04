import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import type { ExamRunSession, LearnSession } from '#/catalog/types.ts';
import { ExamSessionModel } from '#/exam/exam-session-model.ts';
import { LearningRound } from '#/learn/learning-round.ts';

test('learning retry and exit are immutable named transitions', () => {
  const initial: LearnSession = {
    shuffle: false,
    order: ['1', '2'],
    idx: 1,
    ans: { 1: ['A'], 2: ['B'] },
    checked: { 1: true, 2: true },
  };
  const snapshot = structuredClone(initial);
  const retry = new LearningRound(initial).retryWrong({ 1: false, 2: true });
  assert.deepEqual(initial, snapshot);
  assert.deepEqual(retry.order, ['1']);
  assert.deepEqual(retry.ans, { 2: ['B'] });
  assert.deepEqual(retry.checked, { 2: true });
  const resumed = new LearningRound(retry).exitRetry();
  assert.deepEqual(resumed.order, initial.order);
  assert.equal(Object.hasOwn(resumed, 'fullOrder'), false);
  assert.deepEqual(JSON.parse(JSON.stringify(resumed)), resumed);
});

test('exam model guards phases and preserves original snapshots', () => {
  const intro = { phase: 'intro' as const, topic: 'old', size: '10' };
  const model = new ExamSessionModel(intro);
  assert.deepEqual(model.withDomains(['d1']), { phase: 'intro', size: '10', domains: ['d1'] });
  assert.equal(model.clearAnswer('1'), null);
  assert.equal(model.toggleFlag('1'), null);
  const run: ExamRunSession = {
    phase: 'run',
    ids: ['1', '2'],
    idx: 0,
    start: 1,
    ans: { 1: ['A'], 2: ['B'] },
    flagged: ['1'],
  };
  const snapshot = structuredClone(run);
  const attempt = new ExamSessionModel(run);
  assert.equal(attempt.withSize('20'), null);
  const cleared = attempt.clearAnswer('1');
  assert.ok(cleared?.phase === 'run');
  assert.deepEqual(cleared.ans, { 2: ['B'] });
  assert.deepEqual(attempt.toggleFlag('1'), { ...run, flagged: [] });
  assert.deepEqual(run, snapshot);
});
