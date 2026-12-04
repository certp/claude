import { releaseSurfaceFrame, type SurfaceRequest } from '../../src/catalog/question-surface';
import {
  renderQuestionSurface,
  type SurfaceRenderOptions,
} from '../../src/catalog/question-surface.worker';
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

type Variant = {
  name: string;
  parse: typeof richTextRuns;
  options: SurfaceRenderOptions;
};

const variants: Variant[] = [
  { name: 'typescript', parse: referenceRichTextRuns, options: { cacheMetrics: false } },
  { name: 'wasm', parse: richTextRuns, options: { cacheMetrics: false } },
  { name: 'cache', parse: richTextRuns, options: { cacheMetrics: true } },
  {
    name: 'readFrequently',
    parse: richTextRuns,
    options: { cacheMetrics: false, readFrequently: true },
  },
  { name: 'combined', parse: richTextRuns, options: { cacheMetrics: true, readFrequently: true } },
];

function renderBatch(variant: Variant, instrumented = false) {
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
      variant.parse,
      variant.options,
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
  const first = renderBatch(variants[1]);
  for (const variant of variants) renderBatch(variant);

  // Check geometry and actual pixels in an untimed pass. Different Canvas backends
  // may rasterize differently, so the readback hint remains experimental.
  const parity = Object.fromEntries(variants.map(({ name }) => [name, { geometry: 0, pixels: 0 }]));
  for (const { view, request } of scenarios) {
    const reference = renderQuestionSurface(
      view,
      request,
      undefined,
      richTextRuns,
      variants[1].options,
    );
    for (const variant of variants) {
      if (variant.name === 'wasm') continue;
      const frame = renderQuestionSurface(view, request, undefined, variant.parse, variant.options);
      if (
        frame.width !== reference.width ||
        frame.height !== reference.height ||
        frame.pixelWidth !== reference.pixelWidth ||
        frame.pixelHeight !== reference.pixelHeight ||
        JSON.stringify(frame.geometry) !== JSON.stringify(reference.geometry)
      )
        parity[variant.name].geometry++;
      if (
        frame.pixels.length !== reference.pixels.length ||
        frame.pixels.some((value, index) => value !== reference.pixels[index])
      )
        parity[variant.name].pixels++;
      releaseSurfaceFrame(frame);
    }
    releaseSurfaceFrame(reference);
  }
  if (parity.cache.geometry || parity.cache.pixels || parity.typescript.geometry)
    throw new Error('Exact surface parity mismatch');

  const timings = Object.fromEntries(variants.map(({ name }) => [name, [] as number[]]));
  // Rotate the ordering to reduce bias due to JIT, thermal state and GC.
  for (let round = 0; round < 7; round++) {
    for (let offset = 0; offset < variants.length; offset++) {
      const variant = variants[(round + offset) % variants.length];
      timings[variant.name].push(renderBatch(variant).elapsed);
    }
  }
  const comparisons = Object.fromEntries(
    variants.map((variant) => {
      const stages = Array.from({ length: 5 }, () => renderBatch(variant, true).metrics);
      const metrics = Object.fromEntries(
        Object.keys(stages[0]).map((key) => [
          key,
          median(stages.map((stage) => stage[key as SurfaceMetric] ?? 0)),
        ]),
      );

      return [
        variant.name,
        { medianMs: median(timings[variant.name]), metrics, parity: parity[variant.name] },
      ];
    }),
  );
  if (comparisons.cache.metrics.measureCalls >= comparisons.wasm.metrics.measureCalls)
    throw new Error('Metric cache did not reduce native measurements');

  return {
    samples: scenarios.length,
    compileMs,
    initMs,
    firstBatchMs: first.elapsed,
    tsMedianMs: comparisons.typescript.medianMs,
    wasmMedianMs: comparisons.wasm.medianMs,
    metrics: comparisons.cache.metrics,
    comparisons,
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
