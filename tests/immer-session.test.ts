import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import type { LearnSession } from '../src/catalog/types';
import { changeExamDeadline, exitRetry, retryWrong } from '../src/learn/learn-actions';

function session(): LearnSession {
  return {
    order: ['1', '2', '3'],
    idx: 1,
    ans: { '1': ['a'], '2': ['b'], '3': ['c'] },
    checked: { '1': true, '2': true, '3': true },
    shuffle: false,
    optionOrders: null,
    memoryFilters: ['exam-risk'],
    examDeadline: 2000,
  };
}

test('Immer retry preserves the original snapshot and unrelated answer references', () => {
  const before = session();
  const serialized = JSON.stringify(before);
  const next = retryWrong(before, { '1': true, '2': false, '3': true });

  assert.equal(JSON.stringify(before), serialized);
  assert.deepEqual(next.order, ['2']);
  assert.deepEqual(next.fullOrder, before.order);
  assert.deepEqual(next.ans, { '1': ['a'], '3': ['c'] });
  assert.deepEqual(next.checked, { '1': true, '3': true });
  assert.strictEqual(next.ans['1'], before.ans['1']);
  assert.strictEqual(next.ans['3'], before.ans['3']);
  assert.equal(next.idx, 0);
  assert.equal(next.retry, true);

  const restored = exitRetry(next);
  assert.deepEqual(restored.order, before.order);
  assert.strictEqual(restored.ans, next.ans);
  assert.equal(restored.retry, false);
  assert.ok(!Object.hasOwn(restored, 'fullOrder'));
  assert.deepEqual(next.order, ['2']);
  assert.deepEqual(JSON.parse(JSON.stringify(restored)), restored);
});

test('unchanged retry and deadline actions preserve answer and order identity', () => {
  const before = session();
  assert.strictEqual(retryWrong(before, { '1': true, '2': true, '3': true }), before);
  assert.strictEqual(exitRetry(before), before);
  const next = changeExamDeadline(before, undefined, 3000);
  assert.equal(next.examDeadline, undefined);
  assert.deepEqual(next.memoryFilters, ['focus']);
  assert.strictEqual(next.order, before.order);
  assert.strictEqual(next.ans, before.ans);
  assert.strictEqual(next.checked, before.checked);
  assert.equal(before.examDeadline, 2000);
  assert.deepEqual(before.memoryFilters, ['exam-risk']);
});
