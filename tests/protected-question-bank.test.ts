import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { protectQuestionBank } from '../scripts/protect-question-bank';
import {
  localeCoverage,
  memoryMultilingualSource,
  openProtectedBank,
  type QuestionRecord,
} from '../src/catalog/protected-question-bank';

const origin = 'https://example.com';
const mask = Buffer.alloc(32, 7).toString('base64');
const one: QuestionRecord = {
  id: 'one',
  domain: 'd1',
  choiceIds: ['a'],
  correctChoiceIds: ['a'],
  questions: {
    en: { stem: 'English question', choices: { a: 'Yes' } },
    vi: { stem: 'Vietnamese question', choices: { a: 'Có' } },
  },
  explanations: { en: { html: 'English explanation' }, vi: { html: 'Vietnamese explanation' } },
};
const two: QuestionRecord = {
  ...one,
  id: 'two',
  explanations: { vi: { html: 'Legacy Vietnamese' } },
};
const questions = [one, two];

test('metadata is network-free; exam works offline after preparation', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccao', origin, mask);
  const requests: string[] = [];
  let offline = false;
  const reader = await openProtectedBank(bank, 'ccao', origin, mask, async (name) => {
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
    assert.equal(english.q, q.questions.en.stem);
    assert.equal(english.e, undefined);
    assert.equal(english.a, undefined);
    assert.deepEqual(await reader.readAnswers(q.id), q.correctChoiceIds);
  }
  await assert.rejects(reader.readView('one', true, 'en', 'vi'));
  offline = false;
  assert.deepEqual(await reader.read('one'), one);
  assert.equal(requests.length, 5);
});

test('mixed locale sparse packs never fetch unused or missing translations', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccao', origin, mask);
  const requests: string[] = [];
  const reader = await openProtectedBank(bank, 'ccao', origin, mask, async (name) => {
    requests.push(name);

    return chunks.get(name)!;
  });
  assert.deepEqual(localeCoverage(bank), {
    'questions-en': 2,
    'questions-vi': 2,
    'explanations-en': 1,
    'explanations-vi': 2,
  });
  const memory = memoryMultilingualSource(questions);
  const missing = await reader.readView('two', true, 'en', 'en');
  assert.equal(missing.e, undefined);
  assert.equal(missing.missingExplanation, true);
  assert.equal(requests.length, 2);
  const mixed = await reader.readView('two', true, 'en', 'vi');
  assert.equal(mixed.q, two.questions.en.stem);
  assert.equal(mixed.e, two.explanations.vi.html);
  assert.deepEqual(mixed, await memory.readView('two', true, 'en', 'vi'));
  assert.deepEqual(
    requests.sort(),
    [
      bank.packs.core.name,
      bank.packs['questions-en'].name,
      bank.packs['explanations-vi'].name,
    ].sort(),
  );
  assert.deepEqual(await reader.read('two'), two);
});

test('corrupt pack is rejected before caching and retry succeeds', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccao', origin, mask);
  let corrupt = true;
  const reader = await openProtectedBank(bank, 'ccao', origin, mask, async (name) => {
    const bytes = Uint8Array.from(chunks.get(name)!);
    if (corrupt && name === bank.packs['questions-en'].name) bytes[0] ^= 1;

    return bytes;
  });
  await assert.rejects(reader.prepare('en'), /digest/);
  corrupt = false;
  await reader.prepare('en');
  assert.equal((await reader.readView('one', false, 'en')).q, one.questions.en.stem);
});

test('wrong origin, key and record boundaries are rejected', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccao', origin, mask);

  const load = async (name: string) => chunks.get(name)!;

  await assert.rejects(openProtectedBank(bank, 'ccao', 'https://other.example', mask, load));
  await assert.rejects(openProtectedBank(bank, 'ccao', 'null', mask, load));
  const wrong = await openProtectedBank(
    bank,
    'ccao',
    origin,
    Buffer.alloc(32, 8).toString('base64'),
    load,
  );
  await assert.rejects(wrong.read('one'));
  bank.packs['questions-en'].records[0]![0] += 1;
  await assert.rejects(openProtectedBank(bank, 'ccao', origin, mask, load), /Invalid packed/);
});
