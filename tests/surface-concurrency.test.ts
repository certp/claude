import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { createSurfaceConcurrency } from '../src/catalog/surface-concurrency';

test('adaptive surface concurrency responds to cancellation bursts and recovers', () => {
  let time = 0;
  const policy = createSurfaceConcurrency('adaptive', () => time);
  assert.equal(policy.limit(), 8);
  policy.cancelled();
  assert.equal(policy.limit(), 8);
  time = 20;
  policy.cancelled();
  assert.equal(policy.limit(), 2);
  for (let i = 0; i < 3; i++) policy.completed();
  assert.equal(policy.limit(), 2);
  policy.completed();
  assert.equal(policy.limit(), 8);

  policy.cancelled();
  time += 20;
  policy.cancelled();
  assert.equal(policy.limit(), 2);
  time += 79;
  assert.equal(policy.limit(), 2);
  time++;
  assert.equal(policy.limit(), 8);
});

test('isolated cancellations and fixed concurrency do not trigger throttling', () => {
  let time = 0;
  const adaptive = createSurfaceConcurrency('adaptive', () => time);
  adaptive.cancelled();
  time = 51;
  adaptive.cancelled();
  assert.equal(adaptive.limit(), 8);
  const fixed = createSurfaceConcurrency(4);
  fixed.cancelled();
  fixed.cancelled();
  fixed.completed();
  assert.equal(fixed.limit(), 4);
  fixed.reset();
  assert.equal(fixed.limit(), 4);
});
