import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { copyQuestionContent } from '../src/catalog/question-surface.worker';
import { workerCodec } from '../src/catalog/question-worker-protocol';
import type { QuestionView } from '../src/catalog/types';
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
