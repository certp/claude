import assert from 'node:assert/strict';

import { test, vi } from 'vite-plus/test';

import type { SurfaceRequest } from '../src/catalog/question-surface';
import {
  contentRuns,
  describeQuestion,
  layoutTextRuns,
  richTextRuns,
  renderQuestionSurface,
} from '../src/catalog/question-surface.worker';
import { createWorkerTransport } from '../src/catalog/question-worker-client';
import { workerCodec } from '../src/catalog/question-worker-protocol';
import type { QuestionView } from '../src/catalog/types';
import './fixtures/init-surface-parser.ts';

const fixture: QuestionView = {
  id: 'fixture',
  topic: 'd1',
  m: 1,
  q: '<p>Protected synthetic stem.</p>',
  o: [{ k: 'a', h: 'Protected synthetic option.' }],
  a: ['a'],
  e: 'Protected synthetic explanation.',
  tip: { text: 'Protected synthetic tip.', cues: [{ phrase: 'secret cue' }] },
};

const request: SurfaceRequest = {
  section: 'stem',
  order: ['a'],
  width: 200,
  dpr: 2,
  fontSize: 16,
  lineHeight: 24,
  fontWeight: '400',
  fontFamily: 'sans-serif',
  color: '#000000',
};

test('presentation contains only metadata and explicitly revealed answer keys', () => {
  const shown = describeQuestion(fixture, 'ccaf', 'en', 'vi');
  const json = JSON.stringify(shown);
  assert.ok(!json.includes('Protected synthetic') && !json.includes('secret cue'));
  assert.deepEqual(shown.o, [{ k: 'a' }]);
  assert.deepEqual(shown.a, ['a']);
  const hidden = describeQuestion(
    { ...fixture, a: undefined, e: undefined, tip: undefined },
    'ccaf',
    'en',
  );
  assert.ok(!('a' in hidden));
  assert.equal(hidden.hasExplanation, false);
  assert.equal(hidden.tipInfo, undefined);
  for (const e of [undefined, '', '   ']) {
    assert.equal(describeQuestion({ ...fixture, e }, 'ccaf', 'en').hasExplanation, false);
  }
});

test('rich runs preserve entity decoding, code indentation and inline styling', () => {
  const runs = richTextRuns(
    '<p>Tiếng Việt &amp; <strong>bold</strong></p><pre>  x &lt; y\n  z</pre><ol><li>first</li><li>second</li></ol>',
  );
  const text = runs.map((run) => run.text).join('');
  assert.match(text, /Tiếng Việt & bold/);
  assert.match(text, /  x < y\n  z/);
  assert.match(text, /1\. first\n2\. second/);
  assert.ok(runs.some((run) => run.bold && run.text === 'bold'));
  assert.ok(runs.some((run) => run.code && run.text.includes('  x')));
});

test('narrow width reflows without changing grapheme content', () => {
  const runs = richTextRuns('<p>Tiếng Việt và câu hỏi rất dài</p><pre>long_unbroken_token</pre>');

  const measure = (text: string) => Array.from(text).length * 8;

  const wide = layoutTextRuns(runs, request, measure);
  const narrow = layoutTextRuns(runs, { ...request, width: 64 }, measure);
  assert.ok(narrow.height > wide.height);
  assert.ok(narrow.fragments.every((fragment) => fragment.x + measure(fragment.text) <= 64));
  assert.equal(
    narrow.fragments
      .map(({ text }) => text)
      .join('')
      .replace(/\s/g, ''),
    wide.fragments
      .map(({ text }) => text)
      .join('')
      .replace(/\s/g, ''),
  );
});

test('protected bilingual secondary surfaces apply italic font to canvas text', () => {
  const runs = richTextRuns('<p>Tiếng Việt</p>');

  const measure = (text: string) => Array.from(text).length * 8;

  const normal = layoutTextRuns(runs, request, measure);
  const italic = layoutTextRuns(runs, { ...request, fontStyle: 'italic' }, measure);
  assert.ok(italic.fragments.length > 0);
  assert.ok(italic.fragments.every(({ font }) => font.startsWith('italic ')));
  assert.ok(normal.fragments.every(({ font }) => !font.startsWith('italic ')));
});

test('protected surface messages round-trip under the randomized question opcode', () => {
  const codec = workerCodec([101, 202, 303, 404]);
  const message = {
    cert: 'ccaf',
    operation: 'question',
    id: 'fixture',
    requestId: 42,
    reveal: false,
    language: 'vi',
    presentation: request,
  } as const;
  assert.deepEqual(codec.decode(codec.encode(message)), message);
});

test('each section resolves only its own content and stable shuffled answer references', () => {
  const q = {
    ...fixture,
    o: [...fixture.o, { k: 'b', h: 'Second option' }],
    e: 'Correct: [[choice:a]]',
    tip: { text: 'Tip only', contrast: 'Contrast only', cues: [{ phrase: 'Cue only' }] },
  };
  const order = ['b', 'a'];
  const cases = [
    ['stem', 'Protected synthetic stem.'],
    ['choice', 'Protected synthetic option.'],
    ['explanation', 'Correct: B'],
    ['tip', 'Tip only'],
    ['contrast', 'Contrast only'],
    ['cues', 'Cue only'],
  ] as const;
  for (const [section, expected] of cases) {
    const result = contentRuns(q, { ...request, section, choiceKey: 'a', order });
    assert.equal(
      result
        .map(({ text }) => text)
        .join('')
        .trim(),
      expected,
    );
  }
  for (const section of ['explanation', 'tip', 'contrast', 'cues'] as const) {
    assert.throws(
      () => contentRuns({ ...q, a: undefined }, { ...request, section, order }),
      /Solution not revealed/,
    );
  }
  assert.throws(
    () => contentRuns(q, { ...request, section: 'choice', choiceKey: 'missing', order }),
    /Unknown choice/,
  );
  assert.throws(
    () =>
      contentRuns({ ...q, e: '[[choice:unknown]]' }, { ...request, section: 'explanation', order }),
    /Invalid choice references/,
  );
});

test('worker rejects malformed surface messages and locale leakage before reveal', () => {
  const codec = workerCodec([101, 202, 303, 404]);
  for (const invalid of [
    null,
    {},
    [202, 1, 'ccaf', 'fixture', false, 'en', 'vi', request],
    [202, 1, 'ccaf', 'fixture', false, 'en', undefined, {}],
    [202, 1, 'ccaf', 'fixture', false, 'en', undefined, { ...request, section: 'unknown' }],
    [202, 1, 'ccaf', 'fixture', false, 'en', undefined, { ...request, order: [1] }],
    [202, 1, 'ccaf', 'fixture', false, 'en', undefined, { ...request, width: NaN }],
    [202, 1, 'ccaf', 'fixture', false, 'en', undefined, { ...request, section: 'choice' }],
  ]) {
    assert.throws(() => codec.decode(invalid as never));
  }
});

test('surface rendering validates dimensions and option permutations before allocation', () => {
  for (const patch of [
    { width: 0 },
    { width: 4097 },
    { dpr: 4 },
    { fontSize: 0 },
    { lineHeight: 12 },
    { fontFamily: 'x'.repeat(257) },
    { color: 'x'.repeat(129) },
    { order: [] },
    { order: ['b'] },
  ]) {
    assert.throws(
      () => renderQuestionSurface(fixture, { ...request, ...patch }),
      /Invalid surface layout/,
    );
  }
});

test('renderer scales backing pixels and returns only pixel data', () => {
  const scale = vi.fn();
  const fillText = vi.fn();
  const context = {
    font: '',
    fillStyle: '',
    textBaseline: '',
    scale,
    fillText,
    getImageData: (_x: number, _y: number, width: number, height: number) => ({
      data: new Uint8ClampedArray(width * height * 4),
    }),
    measureText: vi.fn((text: string) => ({ width: text.length * 8 })),
  };
  class FakeCanvas {
    width = 0;
    height = 0;

    getContext() {
      return context;
    }
  }
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  try {
    const frame = renderQuestionSurface(fixture, request);
    assert.deepEqual(Object.keys(frame).sort(), [
      'height',
      'pixelHeight',
      'pixelWidth',
      'pixels',
      'width',
    ]);
    assert.equal(frame.pixelWidth, request.width * request.dpr);
    assert.equal(frame.pixelHeight, frame.height * request.dpr);
    assert.equal(frame.pixels.length, frame.pixelWidth * frame.pixelHeight * 4);
    assert.equal(frame.width, request.width);
    assert.ok(frame.height >= request.lineHeight);
    assert.deepEqual(scale.mock.calls, [[2, 2]]);
    assert.ok(fillText.mock.calls.length > 0);
    assert.ok(fillText.mock.calls.every(([, x, y]) => x >= 0 && y >= 0 && y < frame.height));

    const repeated = { ...fixture, q: '<p>repeat repeat repeat repeat repeat repeat</p>' };
    const selectable = { ...request, selectable: true };
    context.measureText.mockClear();
    const baseline = renderQuestionSurface(repeated, selectable, undefined, undefined, {
      cacheMetrics: false,
    });
    const baselineCalls = context.measureText.mock.calls.length;
    context.measureText.mockClear();
    const optimized = renderQuestionSurface(repeated, selectable);
    assert.deepEqual(optimized, baseline);
    assert.ok(context.measureText.mock.calls.length < baselineCalls);
    context.measureText.mockClear();
    renderQuestionSurface(repeated, selectable);
    assert.equal(context.measureText.mock.calls.length > 0, true);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('cancelled and obsolete worker responses clear transferred pixel buffers', async () => {
  const instance = {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    onmessage: undefined as ((event: { data: unknown }) => void) | undefined,
    onmessageerror: undefined as (() => void) | undefined,
  };
  const transport = createWorkerTransport(() => instance as unknown as Worker);
  const controller = new AbortController();
  const response = transport.request(
    {
      cert: 'ccaf',
      operation: 'question',
      id: 'fixture',
      reveal: false,
      language: 'en',
      presentation: request,
    },
    controller.signal,
  );
  await Promise.resolve();
  const [, requestId] = instance.postMessage.mock.calls[0][0];
  controller.abort();
  await assert.rejects(response);
  const pixels = new Uint8ClampedArray([1, 2, 3, 255]);
  const value = { pixels, pixelWidth: 1, pixelHeight: 1, width: 1, height: 1 };
  instance.onmessage?.({ data: { requestId, value } });
  assert.ok(pixels.every((byte) => byte === 0));
  instance.onmessageerror?.();
  pixels.fill(255);
  instance.onmessage?.({ data: { requestId, value } });
  assert.ok(pixels.every((byte) => byte === 0));
});

test('metric cache never reuses unscaled widths after resizing and scaling', () => {
  class FakeCanvas {
    width = 0;
    height = 0;
    scaled = false;

    getContext() {
      return {
        font: '',
        fillStyle: '',
        textBaseline: '',
        scale: () => {
          this.scaled = true;
        },
        fillText: () => {},
        measureText: (text: string) => ({ width: text.length * (this.scaled ? 8.25 : 8) }),
        getImageData: (_x: number, _y: number, width: number, height: number) => ({
          data: new Uint8ClampedArray(width * height * 4),
        }),
      };
    }
  }
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  try {
    const repeated = { ...fixture, q: '<p>repeat repeat repeat repeat</p>' };
    const selectable = { ...request, selectable: true };
    const baseline = renderQuestionSurface(repeated, selectable, undefined, undefined, {
      cacheMetrics: false,
    });
    assert.deepEqual(renderQuestionSurface(repeated, selectable), baseline);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('surface transport drops queued renders and keeps other operations responsive', async () => {
  const instance = {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    onmessage: undefined as ((event: { data: unknown }) => void) | undefined,
  };
  const transport = createWorkerTransport(() => instance as unknown as Worker, 30_000, 2);
  const message = {
    cert: 'ccaf',
    operation: 'question',
    id: 'fixture',
    reveal: false,
    language: 'en',
    presentation: request,
  } as const;
  const first = new AbortController();
  const obsolete = new AbortController();
  const a = transport.request(message, first.signal);
  const b = transport.request(message);
  const dropped = transport.request(message, obsolete.signal);
  const latest = transport.request({ ...message, id: 'latest' });
  const rejected = assert.rejects(dropped);
  obsolete.abort();
  await rejected;
  await Promise.resolve();
  assert.equal(instance.postMessage.mock.calls.length, 2);
  const [, aId] = instance.postMessage.mock.calls[0][0];
  const [, bId] = instance.postMessage.mock.calls[1][0];
  const metadata = transport.request({ cert: 'ccaf', operation: 'metadata' });
  assert.equal(instance.postMessage.mock.calls.length, 3);
  const [, metadataId] = instance.postMessage.mock.calls[2][0];
  instance.onmessage?.({ data: { requestId: metadataId, value: [] } });
  assert.deepEqual(await metadata, []);
  const cancelled = assert.rejects(a);
  first.abort();
  await cancelled;
  assert.equal(instance.postMessage.mock.calls.length, 4);
  instance.onmessage?.({ data: { requestId: aId, error: 'bank.readError' } });
  await Promise.resolve();
  assert.equal(instance.postMessage.mock.calls.length, 5);
  const [, latestId, , latestQuestion] = instance.postMessage.mock.calls[4][0];
  assert.equal(latestQuestion, 'latest');
  instance.onmessage?.({ data: { requestId: bId, value: 'second' } });
  instance.onmessage?.({ data: { requestId: latestId, value: 'latest' } });
  assert.equal(await b, 'second');
  assert.equal(await latest, 'latest');
});

test('cancelled surface without acknowledgement cannot permanently occupy a dispatch slot', async () => {
  vi.useFakeTimers();
  try {
    const instance = {
      postMessage: vi.fn(),
      terminate: vi.fn(),
      onmessage: undefined as ((event: { data: unknown }) => void) | undefined,
    };
    const transport = createWorkerTransport(() => instance as unknown as Worker, 100, 1);
    const message = {
      cert: 'ccaf',
      operation: 'question',
      id: 'fixture',
      reveal: false,
      language: 'en',
      presentation: request,
    } as const;
    const controller = new AbortController();
    const response = transport.request(message, controller.signal);
    await Promise.resolve();
    assert.equal(instance.postMessage.mock.calls.length, 1);
    const cancelled = assert.rejects(response);
    controller.abort();
    await cancelled;
    await vi.advanceTimersByTimeAsync(100);
    assert.equal(instance.terminate.mock.calls.length, 1);
  } finally {
    vi.useRealTimers();
  }
});

test('production transport reduces dispatch after cancellations and releases stale frames', async () => {
  const instance = {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    onmessage: undefined as ((event: { data: unknown }) => void) | undefined,
  };
  const transport = createWorkerTransport(() => instance as unknown as Worker);
  const message = {
    cert: 'ccaf',
    operation: 'question',
    id: 'fixture',
    reveal: false,
    language: 'en',
    presentation: request,
  } as const;
  const controller = new AbortController();
  const obsolete = Array.from({ length: 8 }, () =>
    assert.rejects(transport.request(message, controller.signal)),
  );
  await Promise.resolve();
  assert.equal(instance.postMessage.mock.calls.length, 8);
  const ids = instance.postMessage.mock.calls.map((call) => call[0][1]);
  controller.abort();
  await Promise.all(obsolete);
  assert.equal(instance.postMessage.mock.calls.length, 16);
  const latest = Array.from({ length: 3 }, () => transport.request(message));
  await Promise.resolve();
  assert.equal(instance.postMessage.mock.calls.length, 16);
  for (const requestId of ids) {
    const pixels = new Uint8ClampedArray([1, 2, 3, 255]);
    instance.onmessage?.({
      data: { requestId, value: { pixels, pixelWidth: 1, pixelHeight: 1, width: 1, height: 1 } },
    });
    assert.ok(pixels.every((byte) => byte === 0));
  }
  await Promise.resolve();
  assert.equal(instance.postMessage.mock.calls.length, 18);
  for (const call of instance.postMessage.mock.calls.slice(16))
    instance.onmessage?.({ data: { requestId: call[0][1], value: 'ready' } });
  await Promise.resolve();
  assert.equal(instance.postMessage.mock.calls.length, 19);
  instance.onmessage?.({
    data: { requestId: instance.postMessage.mock.calls[18][0][1], value: 'ready' },
  });
  assert.deepEqual(await Promise.all(latest), ['ready', 'ready', 'ready']);
});
