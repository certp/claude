import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('release CLI rejects mismatched PR bumps and manual version jumps', () => {
  const root = mkdtempSync(join(tmpdir(), 'release-policy-'));
  const script = fileURLToPath(
    new URL('../tools/ci/target/release/release-policy', import.meta.url),
  );

  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' });

  const cli = (...args: string[]) =>
    execFileSync(script, args, {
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
      execFileSync(script, ['check', base, pending], {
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
