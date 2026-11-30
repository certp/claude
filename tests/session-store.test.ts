import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { createSessionStore } from '../src/core/session-store';

test('session store initializes outside render, publishes once and uses the latest snapshot', () => {
  let loads = 0;
  const writes: number[] = [];
  const store = createSessionStore(
    () => ++loads,
    (state) => {
      writes.push(state);
      return true;
    },
  );
  const seen: (number | null)[] = [];
  const unsubscribe = store.subscribe(() => seen.push(store.getSnapshot()));
  assert.equal(store.getSnapshot(), null);
  assert.equal(store.getServerSnapshot(), null);
  assert.equal(
    store.update((state) => state + 1),
    false,
  );
  store.initialize();
  store.initialize();
  store.update((state) => state + 1);
  store.update((state) => state + 1);
  store.update(() => null);
  store.update((state) => state + 1, false);
  unsubscribe();
  store.update((state) => state + 1);
  assert.equal(loads, 1);
  assert.deepEqual(writes, [2, 3, 5]);
  assert.deepEqual(seen, [1, 2, 3, 4]);
  assert.equal(store.getSnapshot(), 5);
});

test('storage failure is reported without discarding the current in-memory session', () => {
  const store = createSessionStore(
    () => 1,
    () => false,
  );
  store.initialize();
  let errors = 0;
  assert.equal(
    store.update(
      (state) => state + 1,
      true,
      () => errors++,
    ),
    true,
  );
  assert.equal(errors, 1);
  assert.equal(store.getSnapshot(), 2);
});
