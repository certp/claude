import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { adaptiveReadback } from './adaptive-readback';

test('adaptive experiment accepts only known opaque sRGB and integer DPR', () => {
  for (const color of ['#111', '#fafafa', 'rgb(24, 24, 27)', 'RGB(0,255,1)']) {
    for (const dpr of [1, 2, 3]) assert.equal(adaptiveReadback({ color, dpr }), true);
    for (const dpr of [1.5, 2.5, 0, 4, NaN]) assert.equal(adaptiveReadback({ color, dpr }), false);
  }
  for (const color of [
    '#1234',
    '#12345678',
    'rgba(35, 120, 180, 0.72)',
    'rgb(35 120 180 / 72%)',
    'rgb(256, 0, 0)',
    'oklch(0.5 0.1 250)',
    'color(display-p3 0.1 0.5 0.7)',
    'transparent',
    'currentColor',
  ])
    assert.equal(adaptiveReadback({ color, dpr: 2 }), false);
});
