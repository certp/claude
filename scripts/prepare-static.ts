import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BANK_FORMAT,
  openProtectedBank,
  type ProtectedQuestionBank,
} from '../src/catalog/protected-question-bank.ts';
import { QUESTION_COUNTS } from '../src/catalog/question-counts.ts';
import type { CertId, Question } from '../src/catalog/types';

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
    ...question.o.map(({ h }) => h),
    ...(question.v?.o ?? []),
    question.tip?.text,
    question.tip?.contrast,
    ...(question.tip?.cues ?? []).flatMap(({ phrase, label }) => [phrase, label]),
  ];

  return values.filter((value): value is string => typeof value === 'string' && value.length >= 40);
}

for (const cert of Object.keys(QUESTION_COUNTS) as CertId[]) {
  const bankChunks = chunks.filter((name) => new RegExp('^' + cert + '-[\\w-]+\\.js$').test(name));
  assert.equal(bankChunks.length, 1, 'Expected one hashed bank chunk for ' + cert);
  const chunk = readFileSync(join(output, 'assets', bankChunks[0]), 'utf8');
  assert.ok(chunk.includes(BANK_FORMAT), 'Expected encrypted bank chunk for ' + cert);
  const source = JSON.parse(
    readFileSync(new URL('../data/' + cert + '.json', import.meta.url), 'utf8'),
  ) as { qs: Question[] };
  const { default: encrypted } = (await import(
    new URL('../dist/assets/' + bankChunks[0], import.meta.url).href
  )) as { default: ProtectedQuestionBank };
  assertKeys(encrypted, ['format', 'origin', 'key', 'records'], 'Unexpected bank fields');
  assert.equal(source.qs.length, QUESTION_COUNTS[cert], 'Source bank inventory mismatch');
  assert.equal(encrypted.records.length, source.qs.length, 'Protected bank inventory mismatch');
  assert.equal(encrypted.origin, process.env.QUESTION_BANK_ORIGIN ?? '', 'Incorrect build origin');
  assert.equal(Buffer.from(encrypted.key, 'base64').length, 32, 'Invalid key length');
  const ivs = new Set<string>();
  for (const record of encrypted.records) {
    assertKeys(record, ['meta', 'iv', 'payload'], 'Unexpected protected record fields');
    assertKeys(record.meta, ['id', 'topic', 'm', 'o'], 'Unexpected public metadata fields');
    for (const option of record.meta.o)
      assertKeys(option, ['k'], 'Unexpected public option fields');
    assert.equal(Buffer.from(record.iv, 'base64').length, 12, 'Invalid IV length');
    assert.ok(!ivs.has(record.iv), 'Duplicate IV');
    ivs.add(record.iv);
    assert.ok(Buffer.from(record.payload, 'base64').length > 16, 'Invalid encrypted record');
  }
  const reader = await openProtectedBank(
    encrypted,
    cert,
    encrypted.origin || 'https://build-verification.invalid',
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
writeFileSync(join(output, '.nojekyll'), '');
writeFileSync(join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log('PASS: static SPA entry points, encrypted hashed question banks, no server output');
