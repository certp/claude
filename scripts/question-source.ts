import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { QUESTION_COUNTS } from '../src/catalog/question-counts.ts';

export const SYNTHETIC_MARKER = '.synthetic-bank';

export const SOURCE_FILE = 'question-source.txt';

export const SYNTHETIC_PREFIX = 'synthetic-';

export const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));

export function questionSource(root = PROJECT_ROOT, mode = process.env.QUESTION_BANK_SOURCE) {
  const source = mode ?? 'real';
  assert.ok(source === 'real' || source === 'synthetic', 'Unknown question bank source');
  const synthetic = source === 'synthetic';
  const marker = join(root, SYNTHETIC_MARKER);
  assert.equal(existsSync(marker), synthetic, 'Question bank source marker mismatch');
  if (synthetic) {
    assert.equal(readFileSync(marker, 'utf8'), 'synthetic-v1\n', 'Invalid synthetic marker');
    assert.ok(
      !existsSync(join(root, 'questions', '.git')),
      'Private checkout in synthetic workspace',
    );
  }
  for (const [cert, count] of Object.entries(QUESTION_COUNTS)) {
    const ids: string[] = JSON.parse(
      readFileSync(join(root, 'questions', 'data', cert, 'index.json'), 'utf8'),
    );
    assert.ok(Array.isArray(ids) && ids.length === count, 'Invalid question inventory');
    assert.equal(new Set(ids).size, count, 'Duplicate question IDs');
    assert.ok(
      ids.every((id) => typeof id === 'string' && id.startsWith(SYNTHETIC_PREFIX) === synthetic),
      'Mixed or unexpected question bank provenance',
    );
  }

  return source;
}

export function assertDeployable(directory: string) {
  assert.equal(
    readFileSync(join(directory, SOURCE_FILE), 'utf8'),
    'real\n',
    'Only a verified real-bank build may be deployed',
  );
}
