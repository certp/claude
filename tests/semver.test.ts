import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { isReleaseVersion, isVersionIncrease } from '../src/core/semver';

test('accepts stable SemVer and rejects malformed or non-release versions', () => {
  for (const version of ['0.1.0', '1.0.0', '10.20.300']) {
    assert.ok(isReleaseVersion(version));
  }
  for (const version of ['', '1.0', 'v1.0.0', '01.0.0', '1.0.0-rc.1', '1.0.0+build']) {
    assert.equal(isReleaseVersion(version), false);
  }
});

test('compares version components numerically and rejects equal or lower versions', () => {
  for (const version of ['1.2.4', '1.3.0', '1.10.0', '2.0.0']) {
    assert.ok(isVersionIncrease('1.2.3', version));
  }
  for (const version of ['1.2.3', '1.2.2', '1.1.99', '0.99.99', 'invalid']) {
    assert.equal(isVersionIncrease('1.2.3', version), false);
  }
});
