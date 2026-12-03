import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';

import { isReleaseVersion } from '../src/shared/core/semver.ts';
import { bumpFromTitle, fragmentBump, nextReleaseVersion } from './release-bump.ts';

const git = (args: string[]) => execFileSync('git', args, { encoding: 'utf8' });

const fragmentPattern = /^changelog\/[a-z0-9][a-z0-9-]*\.md$/;

function fragments(ref: string) {
  return git(['ls-tree', '-r', '--name-only', ref, '--', 'changelog'])
    .trim()
    .split('\n')
    .filter((path) => fragmentPattern.test(path));
}

function note(content: string) {
  const value = content.trim();
  assert.match(value, /^- [^\r\n]+$/, 'Changelog fragment must contain one nonempty bullet');

  return value;
}

function releaseChangelog(previous: string, version: string, notes: string[]) {
  assert.ok(notes.length > 0, 'A release requires pending changelog entries');
  assert.ok(previous.startsWith('# Changelog\n'), 'Invalid CHANGELOG.md header');

  return (
    '# Changelog\n\n## ' +
    version +
    '\n\n' +
    notes.join('\n') +
    '\n' +
    previous.slice('# Changelog\n'.length)
  );
}

function check(base: string, head: string) {
  assert.match(base, /^[a-f0-9]{40}$/);
  assert.match(head, /^[a-f0-9]{40}$/);
  const before = git(['show', base + ':VERSION']).trim();
  const after = git(['show', head + ':VERSION']).trim();
  assert.ok(isReleaseVersion(before) && isReleaseVersion(after), 'Invalid stable VERSION');
  const changed = git(['diff', '--name-only', '--no-renames', base, head]).trim().split('\n');
  const pending = fragments(base);
  const hasHistory = git(['ls-tree', '--name-only', base, '--', 'CHANGELOG.md']).trim() !== '';

  if (before === after) {
    assert.ok(
      !hasHistory || !changed.includes('CHANGELOG.md'),
      'Only release PRs may edit CHANGELOG.md',
    );
    for (const path of pending) {
      assert.ok(
        !changed.includes(path),
        'Do not edit or delete an existing changelog entry: ' + path,
      );
    }
    const entries = changed.filter(
      (path) => path.startsWith('changelog/') && path !== 'changelog/README.md',
    );
    assert.ok(entries.length > 0, 'Add a changelog/<unique-name>.md entry');
    const prNumber = process.env.PR_NUMBER;
    assert.ok(prNumber && /^[1-9][0-9]*$/.test(prNumber), 'PR_NUMBER must be the actual PR number');
    const title = process.env.PR_TITLE;
    const expected = title === undefined ? undefined : bumpFromTitle(title);
    for (const path of entries) {
      const bump = fragmentBump(path);
      if (expected !== undefined) {
        assert.equal(bump, expected, 'Changelog bump must match PR title: ' + path);
      }
      const value = note(git(['show', head + ':' + path]));
      const prefix: string = `- [#${prNumber}] `;
      assert.ok(
        value.startsWith(prefix) &&
          /\S/.test(value.slice(prefix.length)) &&
          !/^\s*\[#/.test(value.slice(prefix.length)),
        'Changelog entry must begin with ' + prefix + 'and a summary: ' + path,
      );
    }

    return;
  }

  assert.equal(after, nextReleaseVersion(before, pending), 'VERSION must match the required bump');
  assert.ok(
    changed.every(
      (path) => path === 'VERSION' || path === 'CHANGELOG.md' || pending.includes(path),
    ),
    'Release PRs may only change VERSION, CHANGELOG.md and consume pending changelog entries',
  );
  assert.deepEqual(fragments(head), [], 'Release PR must consume every pending changelog entry');
  assert.equal(
    git(['show', head + ':CHANGELOG.md']),
    releaseChangelog(
      git(['show', base + ':CHANGELOG.md']),
      after,
      pending.map((path) => note(git(['show', base + ':' + path]))),
    ),
    'Release changelog must contain all pending entries and preserve release history',
  );
}

function pendingFiles() {
  return readdirSync('changelog')
    .map((name) => 'changelog/' + name)
    .filter((path) => fragmentPattern.test(path))
    .sort();
}

function prepare(requested: string) {
  const previous = readFileSync('VERSION', 'utf8').trim();
  const pending = pendingFiles();
  const version = nextReleaseVersion(previous, pending);
  assert.ok(requested === 'auto' || requested === version, 'Expected VERSION ' + version);
  const next = releaseChangelog(
    readFileSync('CHANGELOG.md', 'utf8'),
    version,
    pending.map((path) => note(readFileSync(path, 'utf8'))),
  );
  writeFileSync('CHANGELOG.md', next);
  writeFileSync('VERSION', version + '\n');
  for (const path of pending) unlinkSync(path);
}

const [command, first, second] = process.argv.slice(2);
if (command === 'next' && !first) {
  console.log(nextReleaseVersion(readFileSync('VERSION', 'utf8').trim(), pendingFiles()));
} else if (command === 'prepare' && !second) {
  prepare(first ?? 'auto');
} else if (command === 'check' && first && second) {
  check(first, second);
} else {
  throw new Error(
    'Usage: check-version.ts check <base SHA> <head SHA> | next | prepare [auto|version]',
  );
}
