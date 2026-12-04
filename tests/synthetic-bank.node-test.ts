import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  assertDeployable,
  assertQuestionBuild,
  assertSyntheticAggregates,
  questionSource,
  sealQuestionBuild,
  SOURCE_FILE,
} from '../scripts/question-source.ts';
import { BLUEPRINTS } from '../src/catalog/certificates.ts';
import { QUESTION_COUNTS } from '../src/catalog/question-counts.ts';
import type { CertId } from '../src/catalog/types.ts';
import {
  assertQuestionBuild as assertLegacyBuild,
  questionSource as legacySource,
} from './fixtures/legacy-question-source.ts';
import { generateSyntheticBank, syntheticQuestion } from './fixtures/synthetic-bank.ts';

test('synthetic records are reproducible, independent, and cover all domains', () => {
  for (const [cert, count] of Object.entries(QUESTION_COUNTS)) {
    const records = Array.from({ length: count }, (_, index) =>
      syntheticQuestion(cert as CertId, index),
    );
    assert.deepEqual(
      records,
      records.map((_, index) => syntheticQuestion(cert as CertId, index)),
    );
    assert.equal(new Set(records.map(({ id }) => id)).size, count);
    assert.deepEqual(
      new Set(records.map(({ domain }) => domain)),
      new Set(BLUEPRINTS[cert as CertId].domains.map(({ id }) => id)),
    );
    assert.ok(records.some(({ correctChoiceIds }) => correctChoiceIds.length > 1));
    assert.ok(records.some(({ explanations }) => !explanations.vi));
    assert.ok(records.some(({ explanations }) => !explanations.ja));
    assert.equal(new Set(records.map(({ choiceIds }) => choiceIds.length)).size, 4);
    assert.ok(records.some(({ questions }) => questions.ja.stem.includes('<pre>')));
    for (const record of records) {
      assert.ok(record.id.startsWith('synthetic-'));
      assert.deepEqual(Object.keys(record.questions), ['en', 'vi', 'ja']);
      assert.match(record.questions.ja.stem, /[ぁ-んァ-ン一-龯]/u);
      assert.ok(record.correctChoiceIds.every((id) => record.choiceIds.includes(id)));
      for (const question of Object.values(record.questions))
        assert.deepEqual(Object.keys(question.choices), record.choiceIds);
    }
  }
});

test('generation and provenance fail closed', () => {
  const root = mkdtempSync(join(tmpdir(), 'synthetic-bank-test-'));
  try {
    generateSyntheticBank(root);
    assert.equal(questionSource(root, 'synthetic'), 'synthetic');
    assert.equal(legacySource(root, 'synthetic'), 'synthetic');
    assert.throws(() => questionSource(root, 'real'));
    assert.throws(() => questionSource(root, 'unknown'));
    generateSyntheticBank(root);
    const index = join(root, 'questions/data/ccaf/index.json');
    const ids: string[] = JSON.parse(readFileSync(index, 'utf8'));
    ids[0] = 'unexpected-real-id';
    writeFileSync(index, JSON.stringify(ids));
    assert.throws(() => questionSource(root, 'synthetic'));
    assert.throws(() => generateSyntheticBank(root));
    assert.throws(() => assertDeployable(root));
    writeFileSync(join(root, SOURCE_FILE), 'synthetic\n');
    assert.throws(() => assertDeployable(root));
    writeFileSync(join(root, SOURCE_FILE), 'unknown\n');
    assert.throws(() => assertDeployable(root));
    sealQuestionBuild(root, 'real');
    assertDeployable(root);
    writeFileSync(join(root, 'unexpected.txt'), 'changed');
    assert.throws(() => assertDeployable(root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('generation never overwrites an existing corpus or build', () => {
  const root = mkdtempSync(join(tmpdir(), 'synthetic-bank-test-'));
  try {
    mkdirSync(join(root, 'questions/data'), { recursive: true });
    assert.throws(() => generateSyntheticBank(root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('synthetic diagnostics reject modified records, stale aggregates and mixed build artifacts', () => {
  const root = mkdtempSync(join(tmpdir(), 'synthetic-provenance-'));
  try {
    generateSyntheticBank(root);
    const path = join(root, 'questions/data/ccaf/synthetic-ccaf-0001.json');
    const original = readFileSync(path, 'utf8');
    const record = JSON.parse(original);
    record.questions.en.stem = 'Unverified content';
    writeFileSync(path, JSON.stringify(record) + '\n');
    assert.throws(() => questionSource(root, 'synthetic'));
    writeFileSync(path, original);
    mkdirSync(join(root, 'data'));
    for (const [cert, count] of Object.entries(QUESTION_COUNTS)) {
      const qs = Array.from({ length: count }, (_, index) =>
        syntheticQuestion(cert as CertId, index),
      );
      writeFileSync(join(root, 'data', cert + '.json'), JSON.stringify({ qs }) + '\n');
    }
    assertSyntheticAggregates(root, true);
    writeFileSync(join(root, 'data/ccaf.json'), JSON.stringify({ qs: [record] }));
    assert.throws(() => questionSource(root, 'synthetic'));
    assert.throws(() => assertSyntheticAggregates(root, true));
    const dist = join(root, 'dist');
    mkdirSync(dist);
    writeFileSync(join(dist, 'index.html'), 'synthetic fixture');
    sealQuestionBuild(dist, 'synthetic');
    assertQuestionBuild(dist, 'synthetic');
    assertLegacyBuild(dist, 'synthetic');
    assert.throws(() => assertDeployable(dist));
    writeFileSync(join(dist, 'index.html'), 'unverified artifact');
    assert.throws(() => assertQuestionBuild(dist, 'synthetic'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('repeated generation preserves every source record and index byte-for-byte', () => {
  const first = mkdtempSync(join(tmpdir(), 'synthetic-repeat-'));
  const second = mkdtempSync(join(tmpdir(), 'synthetic-repeat-'));
  try {
    generateSyntheticBank(first);
    generateSyntheticBank(second);
    generateSyntheticBank(first);
    for (const [cert, count] of Object.entries(QUESTION_COUNTS)) {
      const paths = [
        'index.json',
        ...Array.from(
          { length: count },
          (_, index) => syntheticQuestion(cert as CertId, index).id + '.json',
        ),
      ];
      for (const path of paths) {
        const relative = join('questions', 'data', cert, path);
        assert.ok(readFileSync(join(first, relative)).equals(readFileSync(join(second, relative))));
      }
    }
  } finally {
    rmSync(first, { recursive: true, force: true });
    rmSync(second, { recursive: true, force: true });
  }
});
