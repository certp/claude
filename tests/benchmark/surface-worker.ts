import { releaseSurfaceFrame, type SurfaceRequest } from '../../src/catalog/question-surface';
import { renderQuestionSurface } from '../../src/catalog/question-surface.worker';
import {
  initializeSurfaceParser,
  richTextRuns,
  type SurfaceMetric,
} from '../../src/catalog/surface-parser';
import type { QuestionView } from '../../src/catalog/types';
import { referenceRichTextRuns } from '../fixtures/reference-rich-text';

const samples = [
  '<p>Which synthetic operation is correct? &amp; <b>Check the result.</b></p>',
  '<p>Kiểm tra dữ liệu và <em>xác nhận kết quả</em>.</p>'.repeat(8),
  '<p>入力を確認し、結果を記録します。<strong>次の操作</strong>を選択します。</p>'.repeat(8),
  '<pre>  const result = validate(input);\n  record(result &lt; 4);</pre>'.repeat(8),
  '<p>' + 'e\u0301 Việt 日本語 😀 &amp; '.repeat(60) + '</p>',
  '<ol><li>First</li><li><b>Second</b></li></ol><table><tr><td>A</td><td>B</td></tr></table>',
];

const scenarios = samples.flatMap((q) =>
  [false, true].map((selectable) => ({
    view: {
      id: 'synthetic-profile',
      topic: 'd1',
      m: 1,
      q,
      o: [{ k: 'a', h: 'Sample answer' }],
    } satisfies QuestionView,
    request: {
      section: 'stem',
      order: ['a'],
      width: selectable ? 320 : 760,
      dpr: selectable ? 2 : 1,
      fontSize: 16,
      lineHeight: 24,
      fontWeight: '400',
      fontFamily: 'sans-serif',
      color: '#111',
      selectable,
    } satisfies SurfaceRequest,
  })),
);

function median(values: number[]) {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

function renderBatch(parse: typeof richTextRuns, instrumented = false) {
  const metrics: Partial<Record<SurfaceMetric, number>> = {};
  const start = performance.now();
  let pixels = 0;
  let glyphs = 0;
  for (const { view, request } of scenarios) {
    const frame = renderQuestionSurface(
      view,
      request,
      instrumented
        ? (metric, value) => {
            metrics[metric] = (metrics[metric] ?? 0) + value;
          }
        : undefined,
      parse,
    );
    pixels += frame.pixels.length;
    glyphs += frame.geometry?.length ?? 0;
    releaseSurfaceFrame(frame);
  }

  return { elapsed: performance.now() - start, metrics, pixels, glyphs };
}

function benchmark(bytes: ArrayBuffer) {
  const start = performance.now();
  const module = new WebAssembly.Module(bytes);
  const compileMs = performance.now() - start;
  const initStart = performance.now();
  initializeSurfaceParser(module);
  const initMs = performance.now() - initStart;
  const first = renderBatch(richTextRuns);
  renderBatch(referenceRichTextRuns);
  const ts: number[] = [];
  const wasm: number[] = [];
  for (let round = 0; round < 7; round++) {
    const first = round % 2 === 0 ? renderBatch(referenceRichTextRuns) : renderBatch(richTextRuns);
    const second = round % 2 === 0 ? renderBatch(richTextRuns) : renderBatch(referenceRichTextRuns);
    if (first.pixels !== second.pixels || first.glyphs !== second.glyphs)
      throw new Error('Benchmark surface parity mismatch');
    ts.push((round % 2 === 0 ? first : second).elapsed);
    wasm.push((round % 2 === 0 ? second : first).elapsed);
  }
  const stages = Array.from({ length: 5 }, () => renderBatch(richTextRuns, true).metrics);
  const metrics = Object.fromEntries(
    Object.keys(stages[0]).map((key) => [
      key,
      median(stages.map((stage) => stage[key as SurfaceMetric] ?? 0)),
    ]),
  );

  return {
    samples: scenarios.length,
    compileMs,
    initMs,
    firstBatchMs: first.elapsed,
    tsMedianMs: median(ts),
    wasmMedianMs: median(wasm),
    metrics,
  };
}

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<ArrayBuffer>) => void;
  postMessage: (result: unknown) => void;
};
scope.onmessage = ({ data }) => {
  try {
    scope.postMessage(benchmark(data));
  } catch {
    scope.postMessage({ error: 'Surface benchmark failed' });
  }
};
