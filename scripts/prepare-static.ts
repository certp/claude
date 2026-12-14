import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import {
  BANK_FORMAT,
  packNames,
  type QuestionRecord,
  openProtectedBank,
  type ProtectedQuestionBank,
} from '#/catalog/protected-question-bank.ts';
import { QUESTION_COUNTS } from '#/catalog/question-counts.ts';
import type { CertId, QuestionText } from '#/catalog/types.ts';
import { isBuildVersion } from '#/core/build-version.ts';

import { readQuestions } from '../questions/scripts/assemble-banks.mjs';
import { previewRecords } from './markdown-preview.ts';
import { deriveBuildMaterial } from './private/build-material.ts';

const seed = process.env.QUESTION_BUILD_SEED ?? '';
const material = deriveBuildMaterial(seed);
const output = fileURLToPath(new URL('../dist/', import.meta.url));
const html = readFileSync(join(output, 'index.html'), 'utf8');
assert.match(html, /<meta[^>]+name="robots"[^>]+content="noindex"/i);
assert.ok(!existsSync(join(output, 'server')), 'No server build expected');
assert.ok(!existsSync(join(output, 'client')), 'SPA assets belong directly in dist');
assert.ok(!existsSync(join(output, 'data')), 'Raw question banks must not be published');

// GitHub Pages has no SPA rewrite support. Copy only the built HTML shell,
// not the assets, for each supported browser-history URL.
const chunks = readdirSync(join(output, 'assets'));
assert.equal(
  chunks.filter((name) => /^surface_parser-[\w-]+\.wasm$/.test(name)).length,
  1,
  'Expected one hashed surface parser',
);
const files = readdirSync(output, { recursive: true, withFileTypes: true }).filter((entry) =>
  entry.isFile(),
);
assert.ok(
  !files.some((entry) => /\.(?:map|json|md|markdown)$/i.test(entry.name)),
  'No raw JSON, Markdown or source maps in output',
);
assert.ok(!chunks.some((name) => name.endsWith('.map')), 'Source maps must not be published');
assert.ok(
  chunks.some((name) => name.startsWith('question-bank.worker-') && name.endsWith('.js')),
  'Expected isolated question worker',
);
const outputText = files.map((entry) => readFileSync(join(entry.parentPath, entry.name), 'utf8'));
const workerChunks = chunks.filter((name) => name.startsWith('question-bank.worker-'));
assert.equal(workerChunks.length, 1, 'Expected one obfuscated worker entry');
const workerCode = readFileSync(join(output, 'assets', workerChunks[0]), 'utf8');
assert.ok(workerCode.length <= 100_000, 'Worker exceeds 100 KB size budget');
assert.ok(!outputText.some((value) => value.includes(seed)), 'Build seed must not be published');
for (const [cert, mask] of Object.entries(material.masks)) {
  assert.ok(
    files.every((entry, i) => entry.name === workerChunks[0] || !outputText[i].includes(mask)),
    'Worker key share leaked outside worker: ' + cert,
  );
}
console.log('PHASE3 worker bytes=' + Buffer.byteLength(workerCode));
const svgChunks = chunks.filter((name) => /^_?svg-renderer-[\w-]+\.js$/.test(name));
const synthetic = process.env.QUESTION_BANK_SOURCE === 'synthetic';
assert.equal(svgChunks.length, synthetic ? 1 : 0, 'Unexpected SVG renderer chunk');
if (synthetic) {
  const svgBytes = readFileSync(join(output, 'assets', svgChunks[0])).byteLength;
  assert.ok(svgBytes <= 350_000, 'SVG renderer exceeds 350 KB separate chunk budget');
  console.log('SVG renderer bytes=' + svgBytes);
}
assert.ok(
  !outputText.some((value) => /\/\/[#@]\s*sourceMappingURL=data:/i.test(value)),
  'No inline source maps in output',
);

function assertKeys(value: object, keys: string[], label: string) {
  assert.ok(Object.keys(value).sort().join(',') === keys.sort().join(','), label);
}

function contentStrings(question: QuestionRecord) {
  const flatten = (content: QuestionText | undefined) =>
    typeof content === 'object'
      ? [
          JSON.stringify(content),
          content.runs.map(({ text }) => text).join(''),
          ...content.runs.map(({ text }) => text),
          content.diagram?.svg,
        ]
      : [content];

  const values = [
    ...Object.values(question.questions).flatMap(({ stem, choices }) => [
      ...flatten(stem),
      ...Object.values(choices).flatMap(flatten),
    ]),
    ...Object.values(question.explanations).flatMap(({ html, markdown, tip }) => [
      ...flatten(markdown ?? html),
      tip?.text,
      tip?.contrast,
      ...(tip?.cues ?? []).flatMap(({ phrase, label }) => [phrase, label]),
    ]),
  ];

  return values.filter((value): value is string => typeof value === 'string' && value.length >= 40);
}

const expectedAssets = new Set<string>();
for (const cert of Object.keys(QUESTION_COUNTS) as CertId[]) {
  const pattern = new RegExp('^_?' + cert + '-[\\w-]+\\.js$');
  const bankChunks = chunks.filter((name) => pattern.test(name));
  assert.equal(bankChunks.length, 1, 'Expected one hashed bank manifest for ' + cert);
  const chunk = readFileSync(join(output, 'assets', bankChunks[0]), 'utf8');
  assert.ok(chunk.includes(BANK_FORMAT), 'Expected encrypted bank manifest');
  const { default: encrypted } = (await import(
    new URL('../dist/assets/' + bankChunks[0], import.meta.url).href
  )) as { default: ProtectedQuestionBank };
  assertKeys(encrypted, ['format', 'origin', 'index', 'packs'], 'Unexpected bank fields');
  assert.equal(encrypted.index.length, QUESTION_COUNTS[cert], 'Bank inventory mismatch');
  assert.equal(encrypted.origin, process.env.QUESTION_BANK_ORIGIN ?? '', 'Incorrect build origin');
  const binary = new Map<string, Buffer>();
  const ivs = new Set<string>();
  for (const pack of packNames(encrypted)) {
    const descriptor = encrypted.packs[pack];
    assertKeys(descriptor, ['name', 'size', 'share', 'records'], 'Unexpected pack fields');
    const { name, size, share, records } = descriptor;
    const bytes = readFileSync(join(output, 'banks', name));
    assert.equal(bytes.length, size, 'Incorrect binary size');
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 32);
    assert.equal(name, cert + '-' + pack + '-' + hash + '.bin', 'Invalid pack digest');
    assert.equal(Buffer.from(share, 'base64').length, 32, 'Invalid key share');
    assert.equal(records.length, encrypted.index.length, 'Invalid pack inventory');
    for (const range of records) {
      if (!range) continue;
      const [offset, length] = range;
      assert.ok(offset >= 0 && length > 28 && offset + length <= size, 'Invalid record range');
      const iv = bytes.subarray(offset, offset + 12).toString('base64');
      assert.ok(!ivs.has(iv), 'Duplicate IV');
      ivs.add(iv);
    }
    expectedAssets.add(name);
    binary.set(name, bytes);
  }
  const reader = await openProtectedBank(
    encrypted,
    cert,
    encrypted.origin || 'https://build-verification.invalid',
    material.masks[cert],
    async (name) => Uint8Array.from(binary.get(name)!),
  );
  let count = 0;
  const source = fileURLToPath(new URL('../questions/data/', import.meta.url));
  for (const question of previewRecords(
    readQuestions(source, cert) as Iterable<QuestionRecord>,
    cert,
  )) {
    assert.equal(reader.metadata[count++]?.id, question.id, 'Question order mismatch');
    assert.ok(isDeepStrictEqual(await reader.read(question.id), question), 'Record mismatch');
    for (const value of contentStrings(question)) {
      const escaped = JSON.stringify(value).slice(1, -1);
      assert.ok(
        !outputText.some((script) => script.includes(value) || script.includes(escaped)),
        'Plaintext question content leaked',
      );
    }
  }
  assert.equal(count, QUESTION_COUNTS[cert], 'Source bank inventory mismatch');
}
const published = readdirSync(join(output, 'banks'));
assert.ok(
  published.length === expectedAssets.size && published.every((name) => expectedAssets.has(name)),
  'Unexpected binary assets',
);
assert.equal(
  published.length,
  files.filter((entry) => entry.name.endsWith('.bin')).length,
  'Unexpected binary asset location',
);
const buildId = process.env.VITE_APP_BUILD_ID ?? '';
assert.ok(isBuildVersion(buildId), 'Invalid deployment version');
assert.ok(
  outputText.some((value) => value.includes(buildId)),
  'Build ID missing from client',
);
if (process.env.VITE_PREVIEW_PR) {
  for (const revision of [process.env.VITE_PREVIEW_HEAD, process.env.VITE_PREVIEW_COMMIT]) {
    assert.ok(revision && /^[0-9a-f]{40}$/.test(revision), 'Invalid preview revision');
    assert.ok(
      outputText.some((value) => value.includes(revision)),
      'Preview revision missing',
    );
  }
}
