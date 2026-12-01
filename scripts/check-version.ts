import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

import { isReleaseVersion, isVersionIncrease } from '../src/core/semver.ts';

const [base, head] = process.argv.slice(2);
assert.ok(base && head, 'Usage: node scripts/check-version.ts <base SHA> <head SHA>');
const shaPattern = /^[a-f0-9]{40}$/;
assert.ok(shaPattern.test(base) && shaPattern.test(head), 'Expected exact commit SHAs');

const git = (args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();

const next = git(['show', head + ':VERSION']);
assert.ok(isReleaseVersion(next), 'VERSION must be MAJOR.MINOR.PATCH without leading zeros');
const hasBaseVersion = git(['ls-tree', '--name-only', base, '--', 'VERSION']) === 'VERSION';
if (hasBaseVersion) {
  const previous = git(['show', base + ':VERSION']);
  assert.ok(
    isVersionIncrease(previous, next),
    'VERSION must increase: ' + previous + ' -> ' + next,
  );
  console.log('Version increased: ' + previous + ' -> ' + next);
} else {
  console.log('Initial version: ' + next);
}
