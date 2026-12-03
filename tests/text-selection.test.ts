import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import type { SurfaceRequest } from '../src/catalog/question-surface';
import {
  copyQuestionContent,
  layoutTextRuns,
  richTextRuns,
  textGeometry,
} from '../src/catalog/question-surface.worker';
import { workerCodec } from '../src/catalog/question-worker-protocol';
import {
  nearestGlyph,
  orderedRange,
  rangeBoxes,
  selectionBoundary,
} from '../src/catalog/text-selection';
import type { QuestionView } from '../src/catalog/types';
import './fixtures/init-surface-parser.ts';

const request: SurfaceRequest = {
  section: 'stem',
  order: ['a'],
  width: 32,
  dpr: 1,
  fontSize: 16,
  lineHeight: 24,
  fontWeight: '400',
  fontFamily: 'sans-serif',
  color: '#111',
};
const fixture: QuestionView = {
  id: 'synthetic',
  topic: 'd1',
  m: 1,
  q: '<p>One e\u0301 Việt &amp; two</p>',
  o: [{ k: 'a', h: 'Choice A' }],
  a: ['a'],
  e: 'Correct: [[choice:a]]',
};

test('selection geometry uses grapheme offsets and no plaintext across reflow', () => {
  const runs = richTextRuns(fixture.q);
  const source = runs.map((run) => run.text).join('');

  const measure = (text: string) => Array.from(text).length * 8;

  for (const width of [32, 240]) {
    const { fragments } = layoutTextRuns(runs, { ...request, width }, measure);
    const boxes = textGeometry(fragments, source, 24, measure);
    const accent = boxes.find((box) => box.start === source.indexOf('e\u0301'))!;
    assert.equal(source.slice(accent.start, accent.end), 'e\u0301');
    assert.equal(Object.hasOwn(accent, 'text'), false);
    assert.equal(nearestGlyph(boxes, accent.x + 1, accent.y + 12), accent);
    assert.equal(selectionBoundary(accent, accent.x), accent.start);
    assert.ok(rangeBoxes(boxes, orderedRange(accent.end, accent.start)).length);
  }
});

test('copy returns only the selected section and rejects split graphemes', () => {
  const copy = { copy: 'selection', section: 'stem', order: ['a'], start: 4, end: 6 } as const;
  assert.equal(copyQuestionContent(fixture, { ...copy, order: ['a'] }), 'e\u0301');
  assert.throws(() => copyQuestionContent(fixture, { ...copy, order: ['a'], end: 5 }));
  assert.throws(() =>
    copyQuestionContent(
      { ...fixture, a: undefined },
      {
        copy: 'selection',
        section: 'explanation',
        order: ['a'],
        start: 0,
        end: 3,
      },
    ),
  );
  assert.equal(
    copyQuestionContent(fixture, {
      copy: 'selection',
      section: 'explanation',
      order: ['a'],
      start: 9,
      end: 10,
    }),
    'A',
  );
});

test('selection wire rejects unrevealed solution reads and malformed offsets', () => {
  const codec = workerCodec([101, 202, 303, 404]);
  const request = {
    cert: 'ccaf',
    operation: 'question',
    requestId: 1,
    id: 'synthetic',
    reveal: false,
    language: 'en',
    presentation: { copy: 'selection', section: 'stem', order: ['a'], start: 0, end: 3 },
  } as const;
  assert.deepEqual(
    codec.decode(
      codec.encode({ ...request, presentation: { ...request.presentation, order: ['a'] } }),
    ),
    request,
  );
  assert.throws(() =>
    codec.decode([
      202,
      1,
      'ccaf',
      'synthetic',
      false,
      'en',
      undefined,
      {
        copy: 'selection',
        section: 'explanation',
        order: ['a'],
        start: 0,
        end: 3,
      },
    ]),
  );
});

test('selection offsets survive collapsed whitespace across inline runs', () => {
  const runs = richTextRuns('<p>One <b> </b> <i>two</i></p>');
  const source = runs.map((run) => run.text).join('');

  const measure = (text: string) => text.length * 8;

  for (const width of [32, 240]) {
    const layout = layoutTextRuns(runs, { ...request, width }, measure);
    const boxes = textGeometry(layout.fragments, source, 24, measure);
    const start = source.indexOf('two');
    const letters = boxes.filter((box) => box.start >= start && box.end <= start + 3);
    assert.equal(letters.map((box) => source.slice(box.start, box.end)).join(''), 'two');
    assert.ok(boxes.every((box) => box.start >= 0 && box.end <= source.length));
  }
});
