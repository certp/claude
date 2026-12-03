import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { REAL_QUESTION_COUNTS } from '../src/catalog/question-counts.ts';
import type { CertId } from '../src/catalog/types.ts';
import { SYNTHETIC_PREFIX, syntheticQuestion } from './synthetic-records.ts';

export const SYNTHETIC_MARKER = '.synthetic-bank';

export const SOURCE_FILE = 'question-source.txt';

export type BankSource = 'real' | 'synthetic' | 'preview';

export const BUILD_DIGEST = 'question-build.sha256';

export const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));

function expectedRecords(cert: string, count: number) {
  return Array.from({ length: count }, (_, index) => syntheticQuestion(cert as CertId, index));
}

function assertBytes(path: string, expected: string) {
  assert.ok(
    lstatSync(path).isFile() && readFileSync(path).equals(Buffer.from(expected)),
    'Unexpected synthetic file content',
  );
}

export function assertSyntheticAggregates(root = PROJECT_ROOT, required = false) {
  const paths = Object.keys(REAL_QUESTION_COUNTS).map((cert) => join(root, 'data', cert + '.json'));
  if (!required && !paths.some((path) => existsSync(path))) return;
  for (const [cert, count] of Object.entries(REAL_QUESTION_COUNTS)) {
    assertBytes(
      join(root, 'data', cert + '.json'),
      JSON.stringify({ qs: expectedRecords(cert, count) }) + '\n',
    );
  }
}

export function questionSource(root = PROJECT_ROOT, mode = process.env.QUESTION_BANK_SOURCE) {
  const source = mode ?? 'real';
  assert.ok(
    source === 'real' || source === 'synthetic' || source === 'preview',
    'Unknown question bank source',
  );
  const synthetic = source === 'synthetic';
  assert.ok(
    !existsSync(join(root, 'questions', 'data', 'synthetic')),
    'Unexpected private source directory',
  );
  const marker = join(root, SYNTHETIC_MARKER);
  assert.equal(existsSync(marker), synthetic, 'Question bank source marker mismatch');
  if (synthetic) {
    assertBytes(marker, 'synthetic-v1\n');
    assert.ok(
      !existsSync(join(root, 'questions', '.git')),
      'Private checkout in synthetic workspace',
    );
  }
  for (const [cert, count] of Object.entries(REAL_QUESTION_COUNTS)) {
    const directory = join(root, 'questions', 'data', cert);
    if (synthetic) {
      const records = expectedRecords(cert, count);
      assertBytes(
        join(directory, 'index.json'),
        JSON.stringify(records.map(({ id }) => id)) + '\n',
      );
      assert.ok(readdirSync(directory).length === count + 1, 'Unexpected synthetic source files');
      for (const record of records)
        assertBytes(join(directory, record.id + '.json'), JSON.stringify(record) + '\n');
    } else {
      const ids: string[] = JSON.parse(readFileSync(join(directory, 'index.json'), 'utf8'));
      assert.ok(Array.isArray(ids) && ids.length === count, 'Invalid question inventory');
      assert.equal(new Set(ids).size, count, 'Duplicate question IDs');
      assert.ok(
        ids.every((id) => typeof id === 'string' && !id.startsWith(SYNTHETIC_PREFIX)),
        'Mixed or unexpected question bank provenance',
      );
    }
  }

  if (synthetic) assertSyntheticAggregates(root);

  return source;
}

function buildDigest(directory: string) {
  const hash = createHash('sha256');

  function visit(relative: string) {
    for (const name of readdirSync(join(directory, relative)).sort()) {
      const path = relative ? relative + '/' + name : name;
      if (path === BUILD_DIGEST) continue;
      const full = join(directory, path);
      const stat = lstatSync(full);
      if (stat.isDirectory()) visit(path);
      else {
        assert.ok(stat.isFile(), 'Unexpected build artifact type');
        hash.update(JSON.stringify(path));
        hash.update(createHash('sha256').update(readFileSync(full)).digest());
      }
    }
  }

  visit('');

  return hash.digest('hex') + '\n';
}

export function sealQuestionBuild(directory: string, source: BankSource) {
  writeFileSync(join(directory, SOURCE_FILE), source + '\n');
  writeFileSync(join(directory, BUILD_DIGEST), buildDigest(directory));
}

export function assertQuestionBuild(directory: string, source: BankSource) {
  assertBytes(join(directory, SOURCE_FILE), source + '\n');
  assertBytes(join(directory, BUILD_DIGEST), buildDigest(directory));
}

export function assertDeployable(directory: string) {
  assertQuestionBuild(directory, 'real');
}
