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
    e: 'English explanation',
    v: { q: 'Vietnamese question', o: ['Vietnamese answer'], e: 'Vietnamese explanation' },
  },
  {
    id: 'two',
    topic: 'd2',
    m: 1,
    q: 'Synthetic question two.',
    o: [{ k: 'b', h: 'No' }],
    a: ['b'],
    e: 'Legacy explanation',
    v: { q: 'Another translation', o: ['Translated answer'] },
  },
];

test('metadata needs no network; English exam works offline after preparation', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccap', origin, mask);
  const requests: string[] = [];
  let offline = false;
  const reader = await openProtectedBank(bank, 'ccap', origin, mask, async (name) => {
    if (offline) throw new Error('Offline');
    requests.push(name);
    return chunks.get(name)!;
  });
  assert.equal(requests.length, 0);
  await Promise.all([reader.prepare('en'), reader.prepare('en')]);
  assert.deepEqual(requests.sort(), [bank.packs.core.name, bank.packs['questions-en'].name].sort());
  offline = true;
  for (const q of questions) {
    const english = await reader.readView(q.id, false, 'en');
    assert.equal(english.q, q.q);
    assert.equal(english.v, undefined);
    assert.deepEqual(await reader.readAnswers(q.id), q.a);
  }
  await assert.rejects(reader.readView('one', true, 'en', 'vi'));
  offline = false;
  assert.deepEqual(await reader.read('one'), questions[0]);
  assert.equal(requests.length, 5);
});

test('Vietnamese loads no English pack and reports unavailable translations', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccap', origin, mask);
  const requests: string[] = [];
  const reader = await openProtectedBank(bank, 'ccap', origin, mask, async (name) => {
    requests.push(name);
    return chunks.get(name)!;
  });
  const vietnamese = await reader.readView('one', true, 'vi');
  assert.equal(vietnamese.q, questions[0].v?.q);
  assert.equal(vietnamese.v, undefined);
  assert.equal(vietnamese.e, questions[0].v?.e);
  assert.deepEqual(vietnamese.a, questions[0].a);
  const missing = await reader.readView('two', true, 'vi');
  assert.equal(missing.e, undefined);
  assert.equal(missing.missingExplanation, true);
  assert.deepEqual(
    requests.sort(),
    [
      bank.packs.core.name,
      bank.packs['questions-vi'].name,
      bank.packs['explanations-vi'].name,
    ].sort(),
  );
  assert.deepEqual(await reader.read('two'), questions[1]);
  assert.equal(requests.length, 5);
});

test('corrupt pack is rejected before caching; retry works without resetting other packs', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccap', origin, mask);
  let corrupt = true;
  const reader = await openProtectedBank(bank, 'ccap', origin, mask, async (name) => {
    const bytes = Uint8Array.from(chunks.get(name)!);
    if (corrupt && name === bank.packs['questions-en'].name) bytes[0] ^= 1;
    return bytes;
  });
  await assert.rejects(reader.prepare('en'), /digest/);
  corrupt = false;
  await reader.prepare('en');
  assert.equal((await reader.readView('one', false, 'en')).q, questions[0].q);
});

test('wrong origin, key and record boundaries are rejected', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccap', origin, mask);

  const load = async (name: string) => chunks.get(name)!;

  await assert.rejects(openProtectedBank(bank, 'ccap', 'https://other.example', mask, load));
  await assert.rejects(openProtectedBank(bank, 'ccap', 'null', mask, load));
  const wrong = await openProtectedBank(
    bank,
    'ccap',
    origin,
    Buffer.alloc(32, 8).toString('base64'),
    load,
  );
  await assert.rejects(wrong.read('one'));
  bank.packs['questions-en'].records[0][0] += 1;
  await assert.rejects(openProtectedBank(bank, 'ccap', origin, mask, load), /Invalid packed/);
});
