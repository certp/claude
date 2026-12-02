import assert from 'node:assert/strict';

import { test, vi } from 'vite-plus/test';

import { protectQuestionBank } from '../scripts/protect-question-bank';
import { openProtectedBank } from '../src/catalog/protected-question-bank';
import {
  createQuestionReader,
  gradeQuestions,
  localizedQuestion,
  memoryQuestionReader,
  memoryQuestionSource,
} from '../src/catalog/question-reader';
import { createWorkerTransport } from '../src/catalog/question-worker-client';
import { wire } from '../src/catalog/question-worker-protocol';
import type { Question, QuestionReader } from '../src/catalog/types';

const origin = 'https://example.com';
const mask = Buffer.alloc(32, 7).toString('base64');
const questions: Question[] = [
  {
    id: '1',
    topic: 'd1',
    m: 2,
    q: 'Synthetic',
    o: [
      { k: 'a', h: 'A' },
      { k: 'b', h: 'B' },
    ],
    a: ['a', 'b'],
    e: 'Explanation',
    v: { q: 'Câu hỏi', o: ['A', 'B'], e: 'Lời giải tiếng Việt' },
    tip: { text: 'Tip' },
  },
  { id: '2', topic: 'd2', m: 1, q: 'Another', o: [{ k: 'a', h: 'A' }], a: ['a'] },
];

async function contract(reader: QuestionReader) {
  const visible = await reader.get('1', false);
  assert.ok(!('a' in visible) && !('e' in visible) && !('tip' in visible));
  assert.equal(visible.q, questions[0].q);
  assert.deepEqual(visible.v, { q: 'Câu hỏi', o: ['A', 'B'] });
  assert.ok(!Object.hasOwn(visible.v ?? {}, 'e'));
  assert.equal((await reader.get('1', true)).v?.e, 'Lời giải tiếng Việt');
  assert.deepEqual(await reader.get('1', true), questions[0]);
  assert.equal((await reader.grade({ 1: ['a'] }))['1'], false);
  assert.equal((await reader.grade({ 1: ['b', 'a'] }))['1'], true);
  assert.equal((await reader.grade({ 1: ['a', 'a'] }))['1'], false);
  assert.equal((await reader.grade({ 2: [] }))['2'], false);
  await assert.rejects(reader.get('unknown', false));
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(reader.get('1', false, controller.signal));
}

test('plain development and encrypted production readers share the same contract', async () => {
  const source = memoryQuestionSource(questions);
  const { bank, chunks } = protectQuestionBank(questions, 'ccap', origin, mask);
  const protectedSource = await openProtectedBank(bank, 'ccap', origin, mask, async (name) => {
    return chunks.get(name)!;
  });
  assert.deepEqual(protectedSource.metadata, source.metadata);
  await contract(memoryQuestionReader(source));
  await contract(memoryQuestionReader(protectedSource));
});

test('incremental grading reads only changed nonempty answers and caches no plaintext', async () => {
  const source = memoryQuestionSource(questions);
  const grade = vi.fn((answers) => gradeQuestions(source, answers));
  const reader = createQuestionReader({ get: memoryQuestionReader(source).get, grade });
  await reader.grade({ 1: ['a', 'b'] });
  await reader.grade({ 1: ['b', 'a'], 2: ['a'] });
  assert.equal(grade.mock.calls.length, 2);
  assert.deepEqual(Object.keys(grade.mock.calls[1][0]), ['2']);
  assert.equal(reader.cachedGrades({ 1: ['a', 'b'] })?.['1'], true);
  await reader.grade({ 1: ['a'], 2: ['a'] });
  assert.deepEqual(Object.keys(grade.mock.calls[2][0]), ['1']);
  assert.equal(reader.cachedGrades({ 1: ['a'] })?.['1'], false);
  assert.equal(reader.cachedGrades({ 1: ['a', 'b'] }), null);
});

test('worker transport times out, cancels pending requests and recreates failed workers', async () => {
  const instances: {
    postMessage: ReturnType<typeof vi.fn>;
    terminate: ReturnType<typeof vi.fn>;
    onmessage?: (event: { data: unknown }) => void;
    onmessageerror?: () => void;
  }[] = [];
  const transport = createWorkerTransport(() => {
    const instance = { postMessage: vi.fn(), terminate: vi.fn() };
    instances.push(instance);
    return instance as unknown as Worker;
  }, 15);
  const message = { cert: 'ccaf' as const, operation: 'metadata' as const };
  await assert.rejects(transport.request(message), /timed out/);
  assert.equal(instances[0].terminate.mock.calls.length, 1);
  const controller = new AbortController();
  const cancelled = transport.request(message, controller.signal);
  controller.abort();
  await assert.rejects(cancelled);
  assert.ok('cancel' in wire.decode(instances[1].postMessage.mock.calls[1][0]));
  const pending = transport.request(message);
  instances[1].onmessageerror?.();
  await assert.rejects(pending, /Invalid question worker response/);
  const recovered = transport.request(message);
  const [, requestId] = instances[2].postMessage.mock.calls[0][0];
  instances[2].onmessage?.({ data: { requestId, value: [] } });
  assert.deepEqual(await recovered, []);
});

test('explicit locale returns only one rendition and withholds solutions before reveal', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccap', origin, mask);
  const requests: string[] = [];
  const source = await openProtectedBank(bank, 'ccap', origin, mask, async (name) => {
    requests.push(name);
    return chunks.get(name)!;
  });
  const reader = memoryQuestionReader(source);
  const english = await reader.get('1', true, undefined, 'en');
  assert.equal(english.q, questions[0].q);
  assert.equal(english.e, questions[0].e);
  assert.equal(english.v, undefined);
  assert.deepEqual(
    requests.sort(),
    [
      bank.packs.core.name,
      bank.packs['questions-en'].name,
      bank.packs['explanations-en'].name,
    ].sort(),
  );
  const vietnamese = await reader.get('1', true, undefined, 'vi');
  assert.equal(vietnamese.q, questions[0].v?.q);
  assert.equal(vietnamese.e, questions[0].v?.e);
  assert.equal(vietnamese.v, undefined);
  assert.equal(requests.length, 5);
  const hidden = await reader.get('1', false, undefined, 'vi');
  assert.ok(!('a' in hidden) && !('e' in hidden) && !('tip' in hidden));
  assert.equal(hidden.v, undefined);
  const missing = localizedQuestion(
    { ...questions[0], v: { q: 'Vietnamese stem', o: ['A', 'B'] } },
    'vi',
  );
  assert.equal(missing.e, undefined);
  assert.equal(missing.missingExplanation, true);
});

test('mixed locales download only the selected question and explanation packs', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccap', origin, mask);
  const requests: string[] = [];
  const source = await openProtectedBank(bank, 'ccap', origin, mask, async (name) => {
    requests.push(name);
    return chunks.get(name)!;
  });
  const reader = memoryQuestionReader(source);
  const hidden = await reader.get('1', false, undefined, 'en', 'vi');
  assert.equal(hidden.q, questions[0].q);
  assert.ok(!('a' in hidden) && !('e' in hidden) && !('tip' in hidden));
  assert.deepEqual(requests.sort(), [bank.packs.core.name, bank.packs['questions-en'].name].sort());

  const revealed = await reader.get('1', true, undefined, 'en', 'vi');
  assert.equal(revealed.q, questions[0].q);
  assert.deepEqual(revealed.o, questions[0].o);
  assert.equal(revealed.e, questions[0].v?.e);
  assert.equal(revealed.v, undefined);
  assert.deepEqual(
    requests.sort(),
    [
      bank.packs.core.name,
      bank.packs['questions-en'].name,
      bank.packs['explanations-vi'].name,
    ].sort(),
  );
  await reader.get('1', true, undefined, 'en', 'vi');
  assert.equal(requests.length, 3);

  const reversed = await reader.get('1', true, undefined, 'vi', 'en');
  assert.equal(reversed.q, questions[0].v?.q);
  assert.equal(reversed.e, questions[0].e);
  assert.equal(reversed.v, undefined);
  assert.equal(requests.length, 5);
});

test('legacy Vietnamese explanations are never mislabeled as English', async () => {
  const legacy = {
    ...questions[0],
    e: 'Giải thích tiếng Việt',
    v: { q: 'Câu hỏi', o: ['A', 'B'] },
    tip: { text: 'Mẹo tiếng Việt' },
  };
  const { bank, chunks } = protectQuestionBank([legacy], 'ccaf', origin, mask);
  const source = await openProtectedBank(bank, 'ccaf', origin, mask, async (name) => {
    return chunks.get(name)!;
  });
  for (const reader of [
    memoryQuestionReader(memoryQuestionSource([legacy]), true),
    memoryQuestionReader(source, true),
  ]) {
    const vi = await reader.get('1', true, undefined, 'en', 'vi');
    assert.equal(vi.q, legacy.q);
    assert.equal(vi.e, legacy.e);
    assert.deepEqual(vi.tip, legacy.tip);
    const en = await reader.get('1', true, undefined, 'vi', 'en');
    assert.equal(en.q, legacy.v.q);
    assert.equal(en.e, undefined);
    assert.equal(en.tip, undefined);
    assert.equal(en.missingExplanation, true);
  }
});

test('worker protocol carries a separate solution language only for revealed questions', () => {
  const message = {
    requestId: 1,
    cert: 'ccap',
    operation: 'question',
    id: '1',
    reveal: true,
    language: 'en',
    explanationLanguage: 'vi',
  } as const;
  assert.deepEqual(wire.decode(wire.encode(message)), message);
  const hidden = wire.decode(wire.encode({ ...message, reveal: false }));
  assert.ok(!('explanationLanguage' in hidden));
});
