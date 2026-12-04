import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { pixelDifference } from './pixel-difference';

test('visual comparison ignores transparent RGB but detects missing ink', () => {
  const reference = new Uint8ClampedArray([0, 0, 0, 255, 99, 42, 11, 0]);
  const candidate = new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 0]);
  const result = pixelDifference(reference, candidate, 2);
  assert.equal(result.inkUnion, 1);
  assert.equal(result.missingInk, 1);
  assert.equal(result.different, 1);
  assert.equal(result.maxCompositeError, 255);
  assert.equal(result.boundsEqual, false);
});

test('visual comparison distinguishes alpha changes from color changes', () => {
  const reference = new Uint8ClampedArray([0, 0, 0, 200]);
  const lighter = new Uint8ClampedArray([0, 0, 0, 180]);
  const colored = new Uint8ClampedArray([255, 0, 0, 200]);
  const alpha = pixelDifference(reference, lighter, 1);
  const color = pixelDifference(reference, colored, 1);
  assert.equal(alpha.alphaError, 20);
  assert.equal(alpha.maxAlphaError, 20);
  assert.equal(alpha.maxCompositeError, 20);
  assert.equal(alpha.strongInkIntersection, 1);
  assert.equal(alpha.boundsEqual, true);
  assert.equal(color.alphaError, 0);
  assert.equal(color.maxAlphaError, 0);
  assert.equal(color.maxCompositeError, 200);
  assert.equal(pixelDifference(reference, reference, 1).different, 0);
});
