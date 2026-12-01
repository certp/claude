import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readQuestions } from '../questions/scripts/assemble-banks.mjs';
import {
  BANK_FORMAT,
  CHUNK_TARGET,
  openProtectedBank,
  type ProtectedQuestionBank,
} from '../src/catalog/protected-question-bank.ts';
import { QUESTION_COUNTS } from '../src/catalog/question-counts.ts';
import type { CertId, Question } from '../src/catalog/types';
import { isBuildVersion } from '../src/core/build-version.ts';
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
const files = readdirSync(output, { recursive: true, withFileTypes: true }).filter((entry) =>
  entry.isFile(),
);
assert.ok(
  !files.some((entry) => /\.(?:map|json)$/i.test(entry.name)),
  'No raw JSON or source maps in output',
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
assert.ok(
  !outputText.some((value) => /\/\/[#@]\s*sourceMappingURL=data:/i.test(value)),
  'No inline source maps in output',
);

function assertKeys(value: object, keys: string[], label: string) {
  assert.ok(Object.keys(value).sort().join(',') === keys.sort().join(','), label);
}

function contentStrings(question: Question) {
  const values = [
    question.q,
    question.e,
    question.v?.q,
    question.v?.e,
    ...question.o.map(({ h }) => h),
    ...(question.v?.o ?? []),
    question.tip?.text,
    question.tip?.contrast,
    ...(question.tip?.cues ?? []).flatMap(({ phrase, label }) => [phrase, label]),
  ];

  return values.filter((value): value is string => typeof value === 'string' && value.length >= 40);
}

for (const cert of Object.keys(QUESTION_COUNTS) as CertId[]) {
  const bankChunks = chunks.filter((name) =>
    new RegExp('^_?' + cert + '-[\\w-]+\\.js
  assert.equal(bankChunks.length, 1, 'Expected one hashed bank chunk for ' + cert);
  const chunk = readFileSync(join(output, 'assets', bankChunks[0]), 'utf8');
  assert.ok(chunk.includes(BANK_FORMAT), 'Expected encrypted bank chunk for ' + cert);
  const source = {
    qs: [
      ...readQuestions(fileURLToPath(new URL('../questions/data/', import.meta.url)), cert),
    ] as Question[],
  };
  const { default: encrypted } = (await import(
    new URL('../dist/assets/' + bankChunks[0], import.meta.url).href
  )) as { default: ProtectedQuestionBank };
  assertKeys(encrypted, ['format', 'origin', 'share', 'index', 'chunks'], 'Unexpected bank fields');
  assert.equal(source.qs.length, QUESTION_COUNTS[cert], 'Source bank inventory mismatch');
  assert.equal(encrypted.index.length, source.qs.length, 'Protected bank inventory mismatch');
  assert.equal(encrypted.origin, process.env.QUESTION_BANK_ORIGIN ?? '', 'Incorrect build origin');
  assert.equal(Buffer.from(encrypted.share, 'base64').length, 32, 'Invalid key fragment length');
  const binary = new Map(
    encrypted.chunks.map(([name, size]) => {
      const bytes = readFileSync(join(output, 'banks', name));
      assert.equal(bytes.length, size, 'Incorrect binary chunk size');
      assert.equal(
        name,
        cert + '-' + createHash('sha256').update(bytes).digest('hex').slice(0, 32) + '.bin',
        'Invalid binary chunk digest',
      );

      return [name, bytes] as const;
    }),
  );
  const ivs = new Set<string>();
  for (const record of encrypted.index) {
    assert.equal(record.length, 7, 'Unexpected packed metadata fields');
    const [id, topic, count, keys, chunkIndex, offset, length] = record;
    const bytes = binary.get(encrypted.chunks[chunkIndex][0])!;
    assert.ok(bytes.length <= Math.max(CHUNK_TARGET, length), 'Chunk exceeds target');
    assert.ok(
      typeof id === 'string' && typeof topic === 'string' && Number.isSafeInteger(count),
      'Invalid packed metadata',
    );
    assert.ok(
      Array.isArray(keys) && keys.every((key) => typeof key === 'string'),
      'Invalid choice metadata',
    );
    assert.ok(
      Number.isSafeInteger(offset) &&
        Number.isSafeInteger(length) &&
        offset >= 0 &&
        length > 28 &&
        offset + length <= bytes.length,
      'Invalid packed record boundaries',
    );
    const iv = bytes.subarray(offset, offset + 12).toString('base64');
    assert.ok(!ivs.has(iv), 'Duplicate IV');
    ivs.add(iv);
  }
  const reader = await openProtectedBank(
    encrypted,
    cert,
    encrypted.origin || 'https://build-verification.invalid',
    material.masks[cert],
    async (name) => Uint8Array.from(binary.get(name)!),
  );
  for (const question of source.qs) {
    // Compare without printing the confidential expected/actual payload on failure.
    assert.ok(
      JSON.stringify(await reader.read(question.id)) === JSON.stringify(question),
      'Protected record mismatch: ' + cert + '/' + question.id,
    );
    for (const value of contentStrings(question)) {
      const escaped = JSON.stringify(value).slice(1, -1);
      assert.ok(
        !outputText.some((script) => script.includes(value) || script.includes(escaped)),
        'Plaintext question content leaked: ' + cert + '/' + question.id,
      );
    }
  }
  for (const mode of ['learn', 'exam']) {
    const directory = join(output, cert, mode);
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, 'index.html'), html);
  }
  console.log('Bundled question bank: ' + bankChunks[0]);
}
const published = readdirSync(join(output, 'banks'));
assert.equal(
  published.length,
  files.filter((entry) => entry.name.endsWith('.bin')).length,
  'Unexpected binary asset location',
);
assert.ok(published.every((name) => /^(ccaf|ccao|ccap|ccdf)-[0-9a-f]{32}\.bin$/.test(name)));
const buildId = process.env.VITE_APP_BUILD_ID ?? '';
assert.ok(isBuildVersion(buildId), 'Invalid deployment version');
assert.ok(
  outputText.some((value) => value.includes(buildId)),
  'Build ID missing from client',
);
writeFileSync(join(output, 'version.txt'), buildId + '\n');
writeFileSync(join(output, '.nojekyll'), '');
writeFileSync(join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('PASS: static SPA entry points, encrypted hashed question banks, no server output');
).test(name),
  );
  assert.equal(bankChunks.length, 1, 'Expected one hashed bank chunk for ' + cert);
  const chunk = readFileSync(join(output, 'assets', bankChunks[0]), 'utf8');
  assert.ok(chunk.includes(BANK_FORMAT), 'Expected encrypted bank chunk for ' + cert);
  const source = {
    qs: [
      ...readQuestions(fileURLToPath(new URL('../questions/data/', import.meta.url)), cert),
    ] as Question[],
  };
  const { default: encrypted } = (await import(
    new URL('../dist/assets/' + bankChunks[0], import.meta.url).href
  )) as { default: ProtectedQuestionBank };
  assertKeys(encrypted, ['format', 'origin', 'share', 'index', 'chunks'], 'Unexpected bank fields');
  assert.equal(source.qs.length, QUESTION_COUNTS[cert], 'Source bank inventory mismatch');
  assert.equal(encrypted.index.length, source.qs.length, 'Protected bank inventory mismatch');
  assert.equal(encrypted.origin, process.env.QUESTION_BANK_ORIGIN ?? '', 'Incorrect build origin');
  assert.equal(Buffer.from(encrypted.share, 'base64').length, 32, 'Invalid key fragment length');
  const binary = new Map(
    encrypted.chunks.map(([name, size]) => {
      const bytes = readFileSync(join(output, 'banks', name));
      assert.equal(bytes.length, size, 'Incorrect binary chunk size');
      assert.equal(
        name,
        cert + '-' + createHash('sha256').update(bytes).digest('hex').slice(0, 32) + '.bin',
        'Invalid binary chunk digest',
      );

      return [name, bytes] as const;
    }),
  );
  const ivs = new Set<string>();
  for (const record of encrypted.index) {
    assert.equal(record.length, 7, 'Unexpected packed metadata fields');
    const [id, topic, count, keys, chunkIndex, offset, length] = record;
    const bytes = binary.get(encrypted.chunks[chunkIndex][0])!;
    assert.ok(bytes.length <= Math.max(CHUNK_TARGET, length), 'Chunk exceeds target');
    assert.ok(
      typeof id === 'string' && typeof topic === 'string' && Number.isSafeInteger(count),
      'Invalid packed metadata',
    );
    assert.ok(
      Array.isArray(keys) && keys.every((key) => typeof key === 'string'),
      'Invalid choice metadata',
    );
    assert.ok(
      Number.isSafeInteger(offset) &&
        Number.isSafeInteger(length) &&
        offset >= 0 &&
        length > 28 &&
        offset + length <= bytes.length,
      'Invalid packed record boundaries',
    );
    const iv = bytes.subarray(offset, offset + 12).toString('base64');
    assert.ok(!ivs.has(iv), 'Duplicate IV');
    ivs.add(iv);
  }
  const reader = await openProtectedBank(
    encrypted,
    cert,
    encrypted.origin || 'https://build-verification.invalid',
    material.masks[cert],
    async (name) => Uint8Array.from(binary.get(name)!),
  );
  for (const question of source.qs) {
    // Compare without printing the confidential expected/actual payload on failure.
    assert.ok(
      JSON.stringify(await reader.read(question.id)) === JSON.stringify(question),
      'Protected record mismatch: ' + cert + '/' + question.id,
    );
    for (const value of contentStrings(question)) {
      const escaped = JSON.stringify(value).slice(1, -1);
      assert.ok(
        !outputText.some((script) => script.includes(value) || script.includes(escaped)),
        'Plaintext question content leaked: ' + cert + '/' + question.id,
      );
    }
  }
  for (const mode of ['learn', 'exam']) {
    const directory = join(output, cert, mode);
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, 'index.html'), html);
  }
  console.log('Bundled question bank: ' + bankChunks[0]);
}
const published = readdirSync(join(output, 'banks'));
assert.equal(
  published.length,
  files.filter((entry) => entry.name.endsWith('.bin')).length,
  'Unexpected binary asset location',
);
assert.ok(published.every((name) => /^(ccaf|ccao|ccap|ccdf)-[0-9a-f]{32}\.bin$/.test(name)));
const buildId = process.env.VITE_APP_BUILD_ID ?? '';
assert.ok(isBuildVersion(buildId), 'Invalid deployment version');
assert.ok(
  outputText.some((value) => value.includes(buildId)),
  'Build ID missing from client',
);
writeFileSync(join(output, 'version.txt'), buildId + '\n');
writeFileSync(join(output, '.nojekyll'), '');
writeFileSync(join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('PASS: static SPA entry points, encrypted hashed question banks, no server output');
