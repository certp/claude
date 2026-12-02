import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { deriveBuildMaterial } from '../scripts/private/build-material';
import { protectQuestionBank } from '../scripts/protect-question-bank';
import {
  openProtectedBank,
  recordMetadata,
  type QuestionRecord,
} from '../src/catalog/protected-question-bank';
import { workerCodec, type WorkerMessage } from '../src/catalog/question-worker-protocol';

const origin = 'https://example.invalid';
const first = deriveBuildMaterial('1'.repeat(64));
const second = deriveBuildMaterial('2'.repeat(64));
const questions: QuestionRecord[] = Array.from({ length: 200 }, (_, i) => ({
  id: 'synthetic-' + i,
  domain: 'd1',
  choiceIds: ['a', 'b'],
  correctChoiceIds: ['a'],
  questions: {
    en: {
      stem: 'Synthetic fixture ' + i + ': compare two unrelated sample designs.',
      choices: { a: 'Design A', b: 'Design B' },
    },
  },
  explanations: {
    en: { html: 'Synthetic explanation: a deliberately generic test fixture, not exam content.' },
  },
}));

test('a captured Phase 2 request or another build opcode is not reusable', () => {
  const a = workerCodec(first.codes);
  const b = workerCodec(second.codes);
  assert.notDeepEqual(first.codes, second.codes);
  assert.notDeepEqual(first.masks, second.masks);
  const requests: WorkerMessage[] = [
    { requestId: 1, cert: 'ccaf', operation: 'metadata', language: 'en' },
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

test('binary packs remove Base64 overhead and preserve split-key isolation', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccaf', origin, first.masks.ccaf);
  const binaryBytes = [...chunks.values()].reduce((sum, bytes) => sum + bytes.length, 0);
  const base64Bytes = Math.ceil(binaryBytes / 3) * 4;
  assert.ok(binaryBytes < base64Bytes);
  assert.ok(!JSON.stringify(bank).includes(first.masks.ccaf));

  const load = async (name: string) => chunks.get(name)!;

  const correct = await openProtectedBank(bank, 'ccaf', origin, first.masks.ccaf, load);
  assert.deepEqual(correct.metadata, questions.map(recordMetadata));
  assert.deepEqual(await correct.read(questions[100].id), questions[100]);
  const incorrect = await openProtectedBank(bank, 'ccaf', origin, second.masks.ccaf, load);
  await assert.rejects(incorrect.read(questions[0].id));
});

test('worker protocol rejects legacy bilingual requests', () => {
  const codec = workerCodec(first.codes);
  const [metadata, question] = first.codes;
  assert.throws(() => codec.decode([metadata, 1, 'ccaf', 'both'] as never));
  assert.throws(() => codec.decode([question, 2, 'ccaf', 'synthetic-0', false, 'both'] as never));
});
