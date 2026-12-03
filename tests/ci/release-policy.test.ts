import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { test } from 'vite-plus/test';

const script = fileURLToPath(new URL('../../scripts/check-version.ts', import.meta.url));

test('normal PRs require new notes and release PRs consume all pending notes', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'claude-release-'));

  const git = (...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();

  const write = (path: string, content: string) => writeFileSync(join(cwd, path), content);

  const commit = () => {
    git('add', '-A');
    git('commit', '-qm', 'fixture');

    return git('rev-parse', 'HEAD');
  };

  const run = (...args: string[]) =>
    spawnSync(process.execPath, [script, ...args], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, PR_TITLE: 'feat: fixture change', PR_NUMBER: '123' },
    });

  const checkFix = (base: string, head: string) =>
    spawnSync(process.execPath, [script, 'check', base, head], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, PR_TITLE: 'fix: fixture change', PR_NUMBER: '124' },
    });

  try {
    git('init', '-q');
    git('config', 'user.name', 'Fixture');
    git('config', 'user.email', 'fixture@example.test');
    mkdirSync(join(cwd, 'changelog'));
    write('VERSION', '0.9.1\n');
    write('CHANGELOG.md', '# Changelog\n\n## 0.9.1\n\n- Previous release.\n');
    write('changelog/README.md', '# Pending notes\n');
    const base = commit();

    write('feature.txt', 'feature');
    const noNote = commit();
    assert.notEqual(run('check', base, noNote).status, 0);

    write('changelog/minor-feature.md', '- [#123] New feature.\n');
    const feature = commit();
    const featureCheck = run('check', base, feature);
    assert.equal(featureCheck.status, 0, featureCheck.stderr);

    write('changelog/minor-feature.md', '- [#123] Modified previous entry.\n');
    write('changelog/patch-fix.md', '- [#124] Fix a bug.\n');
    const rewritten = commit();
    assert.notEqual(checkFix(feature, rewritten).status, 0);

    git('reset', '--hard', feature);
    write('changelog/patch-fix.md', '- [#124] Fix a bug.\n');
    const pending = commit();
    const fixCheck = checkFix(feature, pending);
    assert.equal(fixCheck.status, 0, fixCheck.stderr);

    write('VERSION', '0.10.0\n');
    const premature = commit();
    assert.notEqual(run('check', pending, premature).status, 0);

    git('reset', '--hard', pending);
    assert.equal(run('prepare', '0.10.0').status, 0);
    const release = commit();
    assert.equal(run('check', pending, release).status, 0);
    const changelog = readFileSync(join(cwd, 'CHANGELOG.md'), 'utf8');
    assert.match(changelog, /## 0\.10\.0\n\n- \[#123\] New feature\.\n- \[#124\] Fix a bug\./);
    assert.match(changelog, /## 0\.9\.1\n\n- Previous release\./);

    write('feature.txt', 'another feature');
    const mixed = commit();
    assert.notEqual(run('check', pending, mixed).status, 0);
    assert.notEqual(run('prepare', '0.9.1').status, 0);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
