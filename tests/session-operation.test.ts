import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { createSessionOperation } from '../src/core/session-operation';
import { createSessionStore } from '../src/core/session-store';

function fixture() {
  const store = createSessionStore(
    () => ({ count: 0 }),
    () => true,
  );
  store.initialize();
  const notices: string[] = [];
  let persisted = 'initial';
  const operation = createSessionOperation(
    store,
    store.update,
    () => persisted,
    (message) => notices.push(message),
  );

  return {
    store,
    operation,
    notices,
    changePersisted: () => {
      persisted = 'other-tab';
    },
  };
}

test('pending grading locks updates and duplicate submissions, and commits once', async () => {
  const { store, operation } = fixture();
  const deferred = Promise.withResolvers<void>();
  let calls = 0;

  const prepare = async () => {
    calls++;
    await deferred.promise;
    return (state: { count: number }) => ({ count: state.count + 1 });
  };

  const first = operation.run(prepare, 'failed');
  assert.equal(operation.getSnapshot(), true);
  await operation.run(prepare, 'failed');
  assert.equal(
    operation.update(() => ({ count: 99 })),
    false,
  );
  deferred.resolve();
  await first;
  assert.equal(calls, 1);
  assert.equal(store.getSnapshot()?.count, 1);
  assert.equal(operation.getSnapshot(), false);
});

test('cancellation and external storage changes prevent stale asynchronous commits', async () => {
  for (const reason of ['unmount', 'other-tab']) {
    const { store, operation, notices, changePersisted } = fixture();
    const deferred = Promise.withResolvers<void>();
    let signal: AbortSignal | undefined;
    const pending = operation.run(async (_snapshot, activeSignal) => {
      signal = activeSignal;
      await deferred.promise;
      return () => ({ count: 10 });
    }, 'failed');
    if (reason === 'unmount') operation.cancel();
    else changePersisted();
    deferred.resolve();
    await pending;
    assert.equal(store.getSnapshot()?.count, 0);
    assert.equal(operation.getSnapshot(), false);
    assert.equal(signal?.aborted, reason === 'unmount');
    assert.equal(notices.length, reason === 'unmount' ? 0 : 1);
  }
});

test('failed grading unlocks the session without writing a result', async () => {
  const { store, operation, notices } = fixture();
  await operation.run(async () => {
    throw new Error('failure');
  }, 'failed');
  assert.deepEqual(notices, ['failed']);
  assert.equal(operation.getSnapshot(), false);
  assert.equal(store.getSnapshot()?.count, 0);
  assert.equal(
    operation.update(() => ({ count: 1 })),
    true,
  );
});
