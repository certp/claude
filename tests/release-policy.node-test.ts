import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bumpFromTitle, fragmentBump, nextReleaseVersion } from '../scripts/release-bump.ts';

test('classifies Conventional Commit titles and requires explicit breaking markers', () => {
  assert.equal(bumpFromTitle('feat(ui): add navigation'), 'minor');
  assert.equal(bumpFromTitle('fix!: change saved data'), 'major');
  assert.equal(bumpFromTitle('feat(api)!: remove endpoint'), 'major');
  for (const type of ['fix', 'perf', 'refactor', 'docs', 'ci', 'chore', 'build', 'style', 'test', 'revert']) {
    assert.equal(bumpFromTitle(type + ': update'), 'patch');
  }
  for (const title of ['update UI', 'feature: add UI', 'fix:', 'fix:  update', 'Fix: update']) {
    assert.throws(() => bumpFromTitle(title));
  }
});

test('uses the highest pending bump and resets lower components', () => {
  const patch = 'changelog/patch-fix.md';
  const minor = 'changelog/minor-feature.md';
  const major = 'changelog/major-breaking.md';
  assert.equal(nextReleaseVersion('0.9.1', [patch]), '0.9.2');
  assert.equal(nextReleaseVersion('0.9.1', [minor, patch]), '0.10.0');
  assert.equal(nextReleaseVersion('0.9.1', [patch, major, minor]), '1.0.0');
  assert.equal(nextReleaseVersion('2.3.4', [major]), '3.0.0');
  assert.throws(() => nextReleaseVersion('0.9.1', []));
  assert.throws(() => nextReleaseVersion('v0.9.1', [patch]));
});

test('grandfathers only explicitly listed pending fragments', () => {
  const old = 'changelog/canvas-text-selection.md';
  assert.equal(fragmentBump(old, true), 'minor');
  assert.throws(() => fragmentBump(old));
  assert.throws(() => fragmentBump('changelog/new-untyped.md', true));
  assert.equal(nextReleaseVersion('0.9.1', [old, 'changelog/patch-fix.md']), '0.10.0');
});
