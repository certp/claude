import assert from 'node:assert/strict';

import { test, vi } from 'vite-plus/test';

import { protectQuestionBank } from '../scripts/protect-question-bank';
import { syntheticQuestion } from './fixtures/synthetic-records.ts';
import {
  memoryMultilingualSource,
  openProtectedBank,
  type QuestionRecord,
} from '../src/catalog/protected-question-bank';
import {
  createQuestionReader,
  gradeQuestions,
  memoryQuestionReader,
  readQuestionDisplay,
} from '../src/catalog/question-reader';
import { createWorkerTransport } from '../src/catalog/question-worker-client';
import { wire } from '../src/catalog/question-worker-protocol';
import type { QuestionReader } from '../src/catalog/types';

const origin = 'https://example.com';
const mask = Buffer.alloc(32, 7).toString('base64');
const questions: QuestionRecord[] = [
  {
    id: '1',
    domain: 'd1',
    choiceIds: ['a', 'b'],
    correctChoiceIds: ['a', 'b'],
    questions: {
      en: { stem: 'Synthetic', choices: { a: 'A', b: 'B' } },
      vi: { stem: 'Câu hỏi', choices: { a: 'A', b: 'B' } },
    },
    explanations: {
      en: { html: 'Explanation', tip: { text: 'Tip' } },
      vi: { html: 'Lời giải tiếng Việt' },
    },
  },
  {
    id: '2',
    domain: 'd2',
    choiceIds: ['a'],
    correctChoiceIds: ['a'],
    questions: { en: { stem: 'Another', choices: { a: 'A' } } },
    explanations: {},
  },
];

async function contract(reader: QuestionReader) {
  const visible = await reader.get('1', false);
  assert.ok(!('a' in visible) && !('e' in visible) && !('tip' in visible) && !('v' in visible));
  assert.equal(visible.q, questions[0].questions.en.stem);
  assert.equal((await reader.get('1', true, undefined, 'en', 'vi')).e, 'Lời giải tiếng Việt');
  assert.deepEqual((await reader.get('1', true)).a, questions[0].correctChoiceIds);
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
  const source = memoryMultilingualSource(questions);
  const { bank, chunks } = protectQuestionBank(questions, 'ccap', origin, mask);
  const protectedSource = await openProtectedBank(bank, 'ccap', origin, mask, async (name) => {
    return chunks.get(name)!;
  });
  assert.deepEqual(protectedSource.metadata, source.metadata);
  await contract(memoryQuestionReader(source));
  await contract(memoryQuestionReader(protectedSource));
});

test('incremental grading reads only changed nonempty answers and caches no plaintext', async () => {
  const source = memoryMultilingualSource(questions);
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

test('mixed locales download only selected packs and preserve missing translations', async () => {
  const { bank, chunks } = protectQuestionBank(questions, 'ccap', origin, mask);
  const requests: string[] = [];
  const source = await openProtectedBank(bank, 'ccap', origin, mask, async (name) => {
    requests.push(name);

    return chunks.get(name)!;
  });
  const reader = memoryQuestionReader(source);
  const hidden = await reader.get('1', false, undefined, 'en', 'vi');
  assert.equal(hidden.q, questions[0].questions.en.stem);
  assert.ok(!('a' in hidden) && !('e' in hidden) && !('tip' in hidden));
  assert.deepEqual(requests.sort(), [bank.packs.core.name, bank.packs['questions-en'].name].sort());
  const revealed = await reader.get('1', true, undefined, 'en', 'vi');
  assert.equal(revealed.q, questions[0].questions.en.stem);
  assert.equal(revealed.e, questions[0].explanations.vi.html);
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
  assert.equal(reversed.q, questions[0].questions.vi.stem);
  assert.equal(reversed.e, questions[0].explanations.en.html);
  assert.equal(requests.length, 5);
  await assert.rejects(reader.get('2', false, undefined, 'vi'), /unavailable/);
});

test('explicit Vietnamese-only solutions never appear as English', async () => {
  const legacy: QuestionRecord = {
    ...questions[0],
    explanations: { vi: { html: 'Giải thích tiếng Việt', tip: { text: 'Mẹo tiếng Việt' } } },
  };
  const { bank, chunks } = protectQuestionBank([legacy], 'ccaf', origin, mask);
  const source = await openProtectedBank(bank, 'ccaf', origin, mask, async (name) =>
    chunks.get(name)!,
  );
  for (const reader of [
    memoryQuestionReader(memoryMultilingualSource([legacy])),
    memoryQuestionReader(source),
  ]) {
    const vi = await reader.get('1', true, undefined, 'en', 'vi');
    assert.equal(vi.q, legacy.questions.en.stem);
    assert.equal(vi.e, legacy.explanations.vi.html);
    assert.deepEqual(vi.tip, legacy.explanations.vi.tip);
    const en = await reader.get('1', true, undefined, 'vi', 'en');
    assert.equal(en.q, legacy.questions.vi.stem);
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

test('bilingual display requests only current question and joins Vietnamese by choice key', async () => {
  const source = memoryQuestionReader(memoryMultilingualSource(questions));
  const get = vi.fn(source.get);
  const reader = { ...source, get };
  const signal = new AbortController().signal;
  const single = await readQuestionDisplay(reader, '1', false, signal, 'en');
  assert.equal(single.translation, undefined);
  assert.equal(get.mock.calls.length, 1);
  get.mockClear();
  const bilingual = await readQuestionDisplay(reader, '1', true, signal, 'bilingual', 'en');
  assert.equal(bilingual.q, 'Synthetic');
  assert.equal(bilingual.translation?.q, 'Câu hỏi');
  assert.deepEqual(bilingual.translation?.choices, { a: 'A', b: 'B' });
  assert.deepEqual(bilingual.a, ['a', 'b']);
  assert.equal(bilingual.e, 'Explanation');
  assert.deepEqual(get.mock.calls, [
    ['1', true, signal, 'en', 'en'],
    ['1', false, signal, 'vi'],
  ]);
  const hidden = await readQuestionDisplay(reader, '1', false, signal, 'bilingual');
  assert.equal(hidden.a, undefined);
  assert.equal(hidden.e, undefined);
  assert.equal(hidden.tip, undefined);
  await assert.rejects(readQuestionDisplay(reader, '2', false, signal, 'bilingual'));
});

test('isolated synthetic stress, unavailable renditions and absent explanations round-trip safely', async () => {
  const base = syntheticQuestion('ccaf', 3);
  const stress: QuestionRecord = {
    ...base,
    questions: {
      en: { ...base.questions.en, stem: base.questions.en.stem.repeat(40) },
    },
    explanations: {},
  };
  const { bank, chunks } = protectQuestionBank([stress], 'ccaf', origin, mask);
  const source = await openProtectedBank(bank, 'ccaf', origin, mask, async (name) =>
    chunks.get(name)!,
  );
  assert.deepEqual(await source.read(stress.id), stress);
  for (const reader of [
    memoryQuestionReader(memoryMultilingualSource([stress])),
    memoryQuestionReader(source),
  ]) {
    const revealed = await reader.get(stress.id, true, undefined, 'en', 'vi');
    assert.equal(revealed.q, stress.questions.en.stem);
    assert.equal(revealed.e, undefined);
    // No solution exists in any locale; this is not a missing translation.
    assert.equal(revealed.missingExplanation, false);
    await assert.rejects(reader.get(stress.id, false, undefined, 'vi'), /unavailable/);
    assert.equal((await reader.grade({ [stress.id]: ['invalid-choice'] }))[stress.id], false);
    assert.equal((await reader.grade({ [stress.id]: stress.correctChoiceIds }))[stress.id], true);
  }
});

test('Japanese synthetic language packs are independent and preserve answer identity', async () => {
  const record = syntheticQuestion('ccaf', 0);
  const untranslated = syntheticQuestion('ccaf', 18);
  const { bank, chunks } = protectQuestionBank([record, untranslated], 'ccaf', origin, mask);
  const requests: string[] = [];
  const source = await openProtectedBank(bank, 'ccaf', origin, mask, async (name) => {
    requests.push(name);

    return chunks.get(name)!;
  });
  const reader = memoryQuestionReader(source);
  const hidden = await reader.get(record.id, false, undefined, 'ja');
  assert.equal(hidden.q, record.questions.ja.stem);
  assert.deepEqual(requests.sort(), [bank.packs.core.name, bank.packs['questions-ja'].name].sort());
  const revealed = await reader.get(record.id, true, undefined, 'ja', 'ja');
  assert.equal(revealed.e, record.explanations.ja?.html);
  assert.deepEqual(revealed.a, record.correctChoiceIds);
  assert.equal((await reader.grade({ [record.id]: record.correctChoiceIds }))[record.id], true);
  assert.ok(requests.includes(bank.packs['explanations-ja'].name));
  const missing = await reader.get(untranslated.id, true, undefined, 'ja', 'ja');
  assert.equal(missing.missingExplanation, true);
  assert.equal(missing.e, undefined);
  assert.ok(!requests.includes(bank.packs['questions-en'].name));
});
