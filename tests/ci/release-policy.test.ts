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

  const run = (...args: string[]) => spawnSync(process.execPath, [script, ...args], { cwd });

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

    write('changelog/feature.md', '- New feature.\n');
    const feature = commit();
    assert.equal(run('check', base, feature).status, 0);

    write('changelog/feature.md', '- Modified previous entry.\n');
    write('changelog/fix.md', '- Fix a bug.\n');
    const rewritten = commit();
    assert.notEqual(run('check', feature, rewritten).status, 0);

    git('reset', '--hard', feature);
    write('changelog/fix.md', '- Fix a bug.\n');
    const pending = commit();
    assert.equal(run('check', feature, pending).status, 0);

    write('VERSION', '0.10.0\n');
    const premature = commit();
    assert.notEqual(run('check', pending, premature).status, 0);

    git('reset', '--hard', pending);
    assert.equal(run('prepare', '0.10.0').status, 0);
    const release = commit();
    assert.equal(run('check', pending, release).status, 0);
    const changelog = readFileSync(join(cwd, 'CHANGELOG.md'), 'utf8');
    assert.match(changelog, /## 0\.10\.0\n\n- New feature\.\n- Fix a bug\./);
    assert.match(changelog, /## 0\.9\.1\n\n- Previous release\./);

    write('feature.txt', 'another feature');
    const mixed = commit();
    assert.notEqual(run('check', pending, mixed).status, 0);
    assert.notEqual(run('prepare', '0.9.1').status, 0);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
