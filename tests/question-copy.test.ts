import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { copyQuestionContent, requiresHtmlParser } from '#/catalog/question-surface.worker.ts';
import { workerCodec } from '#/catalog/question-worker-protocol.ts';
import type { QuestionView } from '#/catalog/types.ts';

import './fixtures/init-surface-parser.ts';

const fixture: QuestionView = {
  id: 'synthetic',
  topic: 'd1',
  m: 1,
  q: '<p>Sample &amp; question</p><pre>  x &lt; y</pre>',
  o: [
    { k: 'a', h: '<b>First</b>' },
    { k: 'b', h: 'Second' },
  ],
  a: ['a'],
  e: '<p>Correct: [[choice:a]]</p>',
};
const order = ['b', 'a'];

test('question copy preserves displayed choice order, entities and code without revealing solutions', () => {
  assert.equal(
    copyQuestionContent(fixture, { copy: 'question', order }),
    'Sample & question\n  x < y\n\nA. Second\n\nB. First',
  );
});

test('explanation copy resolves shuffled references and requires reveal', () => {
  assert.equal(copyQuestionContent(fixture, { copy: 'explanation', order }), 'Correct: B');
  assert.throws(() =>
    copyQuestionContent({ ...fixture, a: undefined }, { copy: 'explanation', order }),
  );
  assert.throws(() => copyQuestionContent({ ...fixture, e: '' }, { copy: 'explanation', order }));
  assert.throws(() => copyQuestionContent(fixture, { copy: 'question', order: ['a', 'a'] }));
});

test('copy wire requests enforce reveal scope and preserve the existing randomized opcode', () => {
  const codec = workerCodec([101, 202, 303, 404]);
  const request = {
    requestId: 1,
    cert: 'ccaf',
    operation: 'question',
    id: 'synthetic',
    reveal: false,
    language: 'en',
    presentation: { copy: 'question', order },
  } as const;
  assert.deepEqual(codec.decode(codec.encode(request)), request);
  assert.throws(() =>
    codec.decode([
      202,
      1,
      'ccaf',
      'synthetic',
      false,
      'en',
      undefined,
      { copy: 'explanation', order },
    ]),
  );
  assert.throws(() =>
    codec.decode([202, 1, 'ccaf', 'synthetic', true, 'en', undefined, { copy: 'question', order }]),
  );
});

test('compiled Markdown copy resolves choice references on text runs without HTML parsing', () => {
  const compiled: QuestionView = {
    ...fixture,
    q: { format: 'markdown-v1', runs: [{ text: 'Synthetic stem', bold: true }] },
    e: {
      format: 'markdown-v1',
      runs: [{ text: 'Correct: ' }, { text: '[[choice:a]]', bold: true }],
      diagram: { svg: '<svg />', width: 10, height: 10 },
    },
  };
  assert.equal(
    copyQuestionContent(compiled, { copy: 'question', order }),
    'Synthetic stem\n\nA. Second\n\nB. First',
  );
  assert.equal(copyQuestionContent(compiled, { copy: 'explanation', order }), 'Correct: B');
  assert.throws(() =>
    copyQuestionContent({ ...compiled, a: undefined }, { copy: 'explanation', order }),
  );
});

test('HTML parser is needed only for the requested legacy content', () => {
  const markdown = { format: 'markdown-v1' as const, runs: [{ text: 'Synthetic' }] };
  const mixed = { ...fixture, q: markdown, e: markdown };
  assert.equal(requiresHtmlParser(mixed, { copy: 'explanation', order }), false);
  assert.equal(requiresHtmlParser(mixed, { copy: 'question', order }), true);
  assert.equal(
    requiresHtmlParser(mixed, { copy: 'selection', section: 'stem', order, start: 0, end: 1 }),
    false,
  );
  assert.equal(
    requiresHtmlParser(mixed, {
      copy: 'selection',
      section: 'choice',
      choiceKey: 'a',
      order,
      start: 0,
      end: 1,
    }),
    true,
  );
  assert.equal(
    requiresHtmlParser(mixed, { copy: 'selection', section: 'tip', order, start: 0, end: 1 }),
    false,
  );
  assert.equal(
    requiresHtmlParser(
      { ...mixed, o: mixed.o.map(({ k }) => ({ k, h: markdown })) },
      { copy: 'question', order },
    ),
    false,
  );
  assert.equal(requiresHtmlParser(fixture, { copy: 'explanation', order }), true);
});
