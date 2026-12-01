import assert from 'node:assert/strict';
import { createCipheriv, randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';

import { test } from 'vite-plus/test';

import { deriveBuildMaterial } from '../scripts/private/build-material';
import { protectQuestionBank } from '../scripts/protect-question-bank';
import { openProtectedBank } from '../src/catalog/protected-question-bank';
import { questionMetadata } from '../src/catalog/question-reader';
import { workerCodec, type WorkerMessage } from '../src/catalog/question-worker-protocol';
import type { Question } from '../src/catalog/types';

const origin = 'https://example.invalid';
const first = deriveBuildMaterial('1'.repeat(64));
const second = deriveBuildMaterial('2'.repeat(64));
const questions: Question[] = Array.from({ length: 200 }, (_, i) => ({
  id: 'synthetic-' + i,
  topic: 'd1',
  m: 1,
  q: 'Synthetic fixture ' + i + ': compare two unrelated sample designs.',
  o: [
    { k: 'a', h: 'Design A' },
    { k: 'b', h: 'Design B' },
  ],
  a: ['a'],
  e: 'Synthetic explanation: a deliberately generic test fixture, not exam content.',
}));

test('a captured Phase 2 request or another build opcode is not reusable', () => {
  const a = workerCodec(first.codes);
  const b = workerCodec(second.codes);
  assert.notDeepEqual(first.codes, second.codes);
  assert.notDeepEqual(first.masks, second.masks);
  const requests: WorkerMessage[] = [
    { requestId: 1, cert: 'ccaf', operation: 'metadata' },
    { requestId: 2, cert: 'ccaf', operation: 'question', id: questions[0].id, reveal: false },
    { requestId: 3, cert: 'ccaf', operation: 'grade', answers: { [questions[0].id]: ['a'] } },
    { cancel: 4 },
  ];
  for (const request of requests) {
    const encoded = a.encode(request);
    assert.deepEqual(a.decode(encoded), request);
    assert.deepEqual(b.decode(b.encode(request)), request);
    assert.throws(() => b.decode(encoded));
    assert.throws(() => a.decode(request as never));
  }
});

test('split keys and packed data require matching build material; metadata ordering stays stable', async () => {
  const source = JSON.stringify({ qs: questions });
  const a = protectQuestionBank(source, 'ccaf', origin, first.masks.ccaf);
  const b = protectQuestionBank(source, 'ccaf', origin, second.masks.ccaf);
  assert.notEqual(a.bytes, b.bytes);
  assert.notDeepEqual(
    a.index.map((item) => item[4]),
    b.index.map((item) => item[4]),
  );
  assert.ok(!('key' in a) && !('records' in a));
  assert.ok(!JSON.stringify(a).includes(first.masks.ccaf));
  const incorrect = await openProtectedBank(a, 'ccaf', origin, second.masks.ccaf);
  await assert.rejects(incorrect.read(questions[0].id));
  const correct = await openProtectedBank(a, 'ccaf', origin, first.masks.ccaf);
  assert.deepEqual(correct.metadata, questions.map(questionMetadata));
  assert.deepEqual(await correct.read(questions[100].id), questions[100]);
  a.index[0][4] = a.index[1][4];
  await assert.rejects(openProtectedBank(a, 'ccaf', origin, first.masks.ccaf), /Invalid packed/);
});

// Reproduce Phase 2's per-record JSON envelope for a synthetic-only comparison.
function phase2Fixture() {
  const format = 'aes-256-gcm+gzip-question-v2';
  const key = randomBytes(32);
  const records = questions.map((question) => {
    const meta = questionMetadata(question);
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from(JSON.stringify([format, 'ccaf', origin, meta])));
    const payload = Buffer.concat([
      cipher.update(gzipSync(JSON.stringify(question))),
      cipher.final(),
      cipher.getAuthTag(),
    ]);

    return { meta, iv: iv.toString('base64'), payload: payload.toString('base64') };
  });

  return { format, origin, key: key.toString('base64'), records };
}

async function readPhase2(bank: ReturnType<typeof phase2Fixture>) {
  const key = await crypto.subtle.importKey(
    'raw',
    Buffer.from(bank.key, 'base64'),
    'AES-GCM',
    false,
    ['decrypt'],
  );
  const records = new Map(bank.records.map((record) => [record.meta.id, record]));

  return async (id: string) => {
    const record = records.get(id)!;
    const plaintext = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: Buffer.from(record.iv, 'base64'),
        additionalData: new TextEncoder().encode(
          JSON.stringify([bank.format, 'ccaf', bank.origin, record.meta]),
        ),
      },
      key,
      Buffer.from(record.payload, 'base64'),
    );
    const stream = new Blob([plaintext]).stream().pipeThrough(new DecompressionStream('gzip'));

    return new Response(stream).json();
  };
}

test('synthetic baseline: measure wire size, reader startup and 20 individual reads', async () => {
  const v2 = phase2Fixture();
  const v3 = protectQuestionBank(
    JSON.stringify({ qs: questions }),
    'ccaf',
    origin,
    first.masks.ccaf,
  );
  const oldSize = Buffer.byteLength(JSON.stringify(v2));
  const newSize = Buffer.byteLength(JSON.stringify(v3));
  assert.ok(newSize < oldSize);
  let started = performance.now();
  const old = await readPhase2(v2);
  const oldOpen = performance.now() - started;
  started = performance.now();
  for (const question of questions.slice(0, 20)) assert.deepEqual(await old(question.id), question);
  const oldRead = performance.now() - started;
  started = performance.now();
  const packed = await openProtectedBank(v3, 'ccaf', origin, first.masks.ccaf);
  const newOpen = performance.now() - started;
  started = performance.now();
  for (const question of questions.slice(0, 20))
    assert.deepEqual(await packed.read(question.id), question);
  const newRead = performance.now() - started;
  console.log(
    'PHASE3 synthetic v2=' +
      oldSize +
      ' v3=' +
      newSize +
      ' v2-open-ms=' +
      oldOpen.toFixed(2) +
      ' v3-open-ms=' +
      newOpen.toFixed(2) +
      ' v2-read-ms=' +
      oldRead.toFixed(2) +
      ' v3-read-ms=' +
      newRead.toFixed(2),
  );
});
