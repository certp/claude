import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { PROJECT_ROOT, questionSource } from './question-source.ts';
import { generateSyntheticBank } from './synthetic-bank.ts';

const engineFiles = [
  'questions/scripts/assemble-banks.mjs',
  'questions/engine/src/catalog/private/codec.ts',
  'questions/engine/scripts/private/protection.ts',
  'questions/engine/scripts/private/build-material.ts',
];

if (process.argv.includes('--prepare')) {
  generateSyntheticBank();
  questionSource(PROJECT_ROOT, 'synthetic');
  console.log('Synthetic question banks prepared.');
} else {
  const tracked = execFileSync('git', ['ls-files', '-z'], {
    cwd: PROJECT_ROOT,
    encoding: 'utf8',
  })
    .split('\0')
    .filter((path) => path && path !== 'questions' && !path.startsWith('questions/'));
  const target = mkdtempSync(join(tmpdir(), 'certp-synthetic-'));
  for (const path of new Set([...tracked, ...engineFiles])) {
    const source = join(PROJECT_ROOT, path);
    assert.ok(lstatSync(source).isFile(), 'Only regular source files may be copied');
    const destination = join(target, path);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(source, destination);
  }
  generateSyntheticBank(target);
  questionSource(target, 'synthetic');
  console.log('Synthetic workspace: ' + target);
  console.log('Enter this directory and set QUESTION_BANK_SOURCE=synthetic before running npm ci.');
}
