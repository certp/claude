import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { protectQuestionBank } from '../scripts/protect-question-bank';
import { openProtectedBank } from '../src/catalog/protected-question-bank';
import type { Question } from '../src/catalog/types';

const origin = 'https://example.com';
const mask = Buffer.alloc(32, 7).toString('base64');
const questions: Question[] = [
  {
    id: 'one',
    topic: 'd1',
    m: 1,
    q: 'Synthetic question one.',
    o: [{ k: 'a', h: 'Yes' }],
    a: ['a'],
  },
  {
    id: 'two',
    topic: 'd2',
    m: 1,
    q: 'Synthetic question two.',
    o: [{ k: 'b', h: 'No' }],
    a: ['b'],
  },
];

test('metadata needs no binary requests; concurrent reads share a lazy chunk', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccaf', origin, mask, 64);
  const requests: string[] = [];
  const reader = await openProtectedBank(bank, 'ccaf', origin, mask, async (name) => {
    requests.push(name);
    return chunks.get(name)!;
  });
  assert.equal(requests.length, 0);
  assert.deepEqual(
    reader.metadata.map(({ id }) => id),
    ['one', 'two'],
  );
  assert.deepEqual(await Promise.all([reader.read('one'), reader.read('one')]), [
    questions[0],
    questions[0],
  ]);
  assert.equal(requests.length, 1);
  assert.deepEqual(await reader.read('two'), questions[1]);
  assert.equal(requests.length, 2);
});

test('tampering affects only the targeted record; invalid origins and boundaries are rejected', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccaf', origin, mask);

  const load = async (name: string) => chunks.get(name)!;

  await assert.rejects(openProtectedBank(bank, 'ccaf', 'https://other.example', mask, load));
  await assert.rejects(openProtectedBank(bank, 'ccaf', 'null', mask, load));
  const record = bank.index[1];
  chunks.get(bank.chunks[record[4]][0])![record[5] + 12] ^= 1;
  const reader = await openProtectedBank(bank, 'ccaf', origin, mask, load);
  assert.deepEqual(await reader.read('one'), questions[0]);
  await assert.rejects(reader.read('two'));
  bank.index[0][5] += 1;
  await assert.rejects(openProtectedBank(bank, 'ccaf', origin, mask, load), /Invalid packed/);
});

test('failed chunk requests are retryable and wrong build material cannot decrypt', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccaf', origin, mask);
  let fail = true;
  const reader = await openProtectedBank(bank, 'ccaf', origin, mask, async (name) => {
    if (fail) throw new Error('Unavailable');
    return chunks.get(name)!;
  });
  await assert.rejects(reader.read('one'));
  fail = false;
  assert.deepEqual(await reader.read('one'), questions[0]);
  const wrong = await openProtectedBank(
    bank,
    'ccaf',
    origin,
    Buffer.alloc(32, 8).toString('base64'),
    async (name) => chunks.get(name)!,
  );
  await assert.rejects(wrong.read('one'));
});
