import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { normalizePremultiplied } from './normalize-premultiplied';

test('premultiplied round trip preserves alpha and opaque colors', () => {
  const pixels = new Uint8ClampedArray([255, 100, 5, 0, 255, 23, 64, 128, 12, 13, 14, 255]);
  normalizePremultiplied(pixels);
  assert.deepEqual([...pixels], [0, 0, 0, 0, 255, 24, 64, 128, 12, 13, 14, 255]);
  const once = pixels.slice();
  normalizePremultiplied(pixels);
  assert.deepEqual(pixels, once);
});

test('premultiplied round trip changes composite intensity by at most one level', () => {
  const pixels = new Uint8ClampedArray(256 * 256 * 4);
  for (let alpha = 0; alpha < 256; alpha++) {
    for (let channel = 0; channel < 256; channel++) {
      pixels.set([channel, channel, channel, alpha], (alpha * 256 + channel) * 4);
    }
  }
  const before = pixels.slice();
  normalizePremultiplied(pixels);
  for (let offset = 0; offset < pixels.length; offset += 4) {
    assert.equal(pixels[offset + 3], before[offset + 3]);
    assert.ok((Math.abs(pixels[offset] - before[offset]) * before[offset + 3]) / 255 <= 1);
  }
});
