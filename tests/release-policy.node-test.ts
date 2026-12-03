import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { bumpFromTitle, fragmentBump, nextReleaseVersion } from '../scripts/release-bump.ts';

test('classifies Conventional Commit titles and requires explicit breaking markers', () => {
  assert.equal(bumpFromTitle('feat(ui): add navigation'), 'minor');
  assert.equal(bumpFromTitle('fix!: change saved data'), 'major');
  assert.equal(bumpFromTitle('feat(api)!: remove endpoint'), 'major');
  for (const type of [
    'fix',
    'perf',
    'refactor',
    'docs',
    'ci',
    'chore',
    'build',
    'style',
    'test',
    'revert',
  ]) {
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

test('release CLI rejects mismatched PR bumps and manual version jumps', () => {
  const root = mkdtempSync(join(tmpdir(), 'release-policy-'));
  const script = fileURLToPath(new URL('../scripts/check-version.ts', import.meta.url));

  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' });

  const cli = (...args: string[]) =>
    execFileSync(process.execPath, [script, ...args], {
      cwd: root,
      encoding: 'utf8',
      stdio: 'pipe',
      env: { ...process.env, PR_TITLE: 'feat: add navigation', PR_NUMBER: '123' },
    });

  try {
    git('init', '-q');
    git('config', 'user.name', 'Release test');
    git('config', 'user.email', 'release@example.invalid');
    mkdirSync(join(root, 'changelog'));
    writeFileSync(join(root, 'VERSION'), '0.9.1\n');
    writeFileSync(join(root, 'CHANGELOG.md'), '# Changelog\n\n## Earlier deployments\n');
    git('add', '.');
    git('commit', '-qm', 'initial');
    const base = git('rev-parse', 'HEAD').trim();
    const patch = join(root, 'changelog/patch-navigation.md');
    const minor = join(root, 'changelog/minor-navigation.md');
    writeFileSync(patch, '- [#123] Add navigation.\n');
    git('add', '.');
    git('commit', '-qm', 'wrong bump');
    assert.throws(() => cli('check', base, git('rev-parse', 'HEAD').trim()));
    rmSync(patch);
    for (const invalid of [
      '- Add navigation.',
      '- [#124] Add navigation.',
      '- [#0123] Add navigation.',
      '- [#<PR number>] Add navigation.',
      '- [#123] ',
      '- [#123] [#123] Add navigation.',
      '- [#123] Add navigation.\n- Extra bullet.',
    ]) {
      writeFileSync(minor, invalid + '\n');
      git('add', '-A');
      git('commit', '-qm', 'invalid PR reference');
      assert.throws(
        () => cli('check', base, git('rev-parse', 'HEAD').trim()),
        /Changelog fragment must contain one nonempty bullet|Changelog entry must begin with/,
      );
    }
    writeFileSync(minor, '- [#123] Add navigation.\n');
    git('add', '-A');
    git('commit', '-qm', 'correct bump');
    const pending = git('rev-parse', 'HEAD').trim();
    cli('check', base, pending);
    assert.throws(() =>
      execFileSync(process.execPath, [script, 'check', base, pending], {
        cwd: root,
        encoding: 'utf8',
        stdio: 'pipe',
        env: { ...process.env, PR_TITLE: 'feat: add navigation', PR_NUMBER: '' },
      }),
    );
    assert.equal(cli('next').trim(), '0.10.0');
    assert.throws(() => cli('prepare', '0.9.2'));
    assert.equal(readFileSync(join(root, 'VERSION'), 'utf8'), '0.9.1\n');
    cli('prepare', 'auto');
    assert.equal(readFileSync(join(root, 'VERSION'), 'utf8'), '0.10.0\n');
    assert.match(readFileSync(join(root, 'CHANGELOG.md'), 'utf8'), /- \[#123\] Add navigation\./);
    git('add', '-A');
    git('commit', '-qm', 'release');
    cli('check', pending, git('rev-parse', 'HEAD').trim());
    assert.throws(() => cli('next'));
    writeFileSync(join(root, 'VERSION'), '1.0.0\n');
    git('add', 'VERSION');
    git('commit', '-qm', 'wrong release');
    assert.throws(() => cli('check', pending, git('rev-parse', 'HEAD').trim()));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
