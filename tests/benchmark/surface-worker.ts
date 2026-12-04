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
import { adaptiveReadback } from './adaptive-readback';
import { normalizePremultiplied } from './normalize-premultiplied';
import { pixelDifference } from './pixel-difference';
import { verifyReadbackMatrix } from './readback-matrix';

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
  adaptive?: boolean;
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
  { name: 'typescriptCache', parse: referenceRichTextRuns, options: { cacheMetrics: true } },
  { name: 'adaptive', parse: richTextRuns, options: { cacheMetrics: true }, adaptive: true },
  { name: 'cropped', parse: richTextRuns, options: { cropReadback: true } },
];

function renderOptions(variant: Variant, request: SurfaceRequest) {
  return variant.adaptive
    ? { ...variant.options, readFrequently: adaptiveReadback(request) }
    : variant.options;
}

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
      renderOptions(variant, request),
    );
    pixels += frame.pixels.length;
    glyphs += frame.geometry?.length ?? 0;
    releaseSurfaceFrame(frame);
  }

  return { elapsed: performance.now() - start, metrics, pixels, glyphs };
}

function mixedBenchmark() {
  const mixed = scenarios.map(({ view, request }, index) => ({
    view,
    request: {
      ...request,
      dpr: [1, 1.5, 2, 3][index % 4],
      color: ['#111', '#fafafa', '#171717', 'rgba(35, 120, 180, 0.72)'][index % 4],
    },
  }));
  const modes = ['cache', 'adaptive', 'normalized', 'cropped'] as const;
  const times: Record<(typeof modes)[number], number[]> = {
    cache: [],
    adaptive: [],
    normalized: [],
    cropped: [],
  };
  const eligible = mixed.filter(({ request }) => adaptiveReadback(request)).length;
  for (let round = 0; round < 10; round++) {
    for (let offset = 0; offset < modes.length; offset++) {
      const mode = modes[(round + offset) % modes.length];
      for (const { view, request } of mixed) {
        const start = performance.now();
        const readFrequently =
          (mode === 'adaptive' || mode === 'normalized') && adaptiveReadback(request);
        const frame = renderQuestionSurface(view, request, undefined, richTextRuns, {
          readFrequently,
          cropReadback: mode === 'cropped',
        });
        if (mode === 'normalized' && readFrequently) normalizePremultiplied(frame.pixels);
        releaseSurfaceFrame(frame);
        times[mode].push(performance.now() - start);
      }
    }
  }

  return {
    surfaces: mixed.length,
    rounds: 10,
    eligible,
    latency: Object.fromEntries(
      modes.map((mode) => {
        const sorted = [...times[mode]].sort((a, b) => a - b);

        return [
          mode,
          {
            medianMs: median(sorted),
            p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1],
            totalMs: sorted.reduce((sum, value) => sum + value, 0),
          },
        ];
      }),
    ),
  };
}

let stage = 'initialize';
let activeVariant = 'none';

function benchmark(bytes: ArrayBuffer) {
  const start = performance.now();
  const module = new WebAssembly.Module(bytes);
  const compileMs = performance.now() - start;
  const initStart = performance.now();
  initializeSurfaceParser(module);
  const initMs = performance.now() - initStart;
  stage = 'warmup';
  activeVariant = 'wasm';
  const first = renderBatch(variants[1]);
  for (const variant of variants) {
    activeVariant = variant.name;
    renderBatch(variant);
  }

  // Check geometry and actual pixels in an untimed pass. Different Canvas backends
  // may rasterize differently, so the readback hint remains experimental.
  stage = 'parity';
  const parity = Object.fromEntries(variants.map(({ name }) => [name, { geometry: 0, pixels: 0 }]));
  const visual = Object.fromEntries(
    variants.map(({ name }) => [
      name,
      {
        inkUnion: 0,
        inkIntersection: 0,
        strongInkUnion: 0,
        strongInkIntersection: 0,
        missingInk: 0,
        addedInk: 0,
        different: 0,
        alphaError: 0,
        compositeError: 0,
        maxCompositeError: 0,
        boundsMismatches: 0,
        sizeMismatches: 0,
      },
    ]),
  );
  for (const { view, request } of scenarios) {
    activeVariant = 'wasm';
    const reference = renderQuestionSurface(
      view,
      request,
      undefined,
      richTextRuns,
      variants[1].options,
    );
    for (const variant of variants) {
      activeVariant = variant.name;
      const frame = renderQuestionSurface(
        view,
        request,
        undefined,
        variant.parse,
        renderOptions(variant, request),
      );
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
      const aggregate = visual[variant.name];
      if (
        frame.pixelWidth === reference.pixelWidth &&
        frame.pixelHeight === reference.pixelHeight &&
        frame.pixels.length === reference.pixels.length
      ) {
        const diff = pixelDifference(reference.pixels, frame.pixels, reference.pixelWidth);
        aggregate.inkUnion += diff.inkUnion;
        aggregate.inkIntersection += diff.inkIntersection;
        aggregate.strongInkUnion += diff.strongInkUnion;
        aggregate.strongInkIntersection += diff.strongInkIntersection;
        aggregate.missingInk += diff.missingInk;
        aggregate.addedInk += diff.addedInk;
        aggregate.different += diff.different;
        aggregate.alphaError += diff.alphaError;
        aggregate.compositeError += diff.compositeError;
        aggregate.maxCompositeError = Math.max(aggregate.maxCompositeError, diff.maxCompositeError);
        if (!diff.boundsEqual) aggregate.boundsMismatches++;
      } else {
        aggregate.sizeMismatches++;
      }
      releaseSurfaceFrame(frame);
    }
    releaseSurfaceFrame(reference);
  }
  const parityFailed =
    parity.wasm.geometry ||
    parity.wasm.pixels ||
    parity.cache.geometry ||
    parity.cache.pixels ||
    parity.typescript.geometry ||
    parity.typescript.pixels ||
    parity.typescriptCache.geometry ||
    parity.typescriptCache.pixels;
  stage = 'timing';

  const timings = Object.fromEntries(variants.map(({ name }) => [name, [] as number[]]));
  // Rotate the ordering to reduce bias due to JIT, thermal state and GC.
  for (let round = 0; round < 7; round++) {
    for (let offset = 0; offset < variants.length; offset++) {
      const variant = variants[(round + offset) % variants.length];
      activeVariant = variant.name;
      timings[variant.name].push(renderBatch(variant).elapsed);
    }
  }
  stage = 'metrics';
  const comparisons = Object.fromEntries(
    variants.map((variant) => {
      activeVariant = variant.name;
      const stages = Array.from({ length: 5 }, () => renderBatch(variant, true).metrics);
      const metrics = Object.fromEntries(
        Object.keys(stages[0]).map((key) => [
          key,
          median(stages.map((stage) => stage[key as SurfaceMetric] ?? 0)),
        ]),
      );

      return [
        variant.name,
        {
          medianMs: median(timings[variant.name]),
          metrics,
          parity: parity[variant.name],
          visual: visual[variant.name],
        },
      ];
    }),
  );
  const cacheFailed =
    comparisons.cache.metrics.measureCalls >= comparisons.wasm.metrics.measureCalls;
  stage = 'visual-matrix';
  activeVariant = 'combined';
  const matrix = verifyReadbackMatrix(samples);
  stage = 'mixed-workload';
  activeVariant = 'normalized';
  const mixed = mixedBenchmark();

  return {
    samples: scenarios.length,
    compileMs,
    initMs,
    firstBatchMs: first.elapsed,
    tsMedianMs: comparisons.typescript.medianMs,
    wasmMedianMs: comparisons.wasm.medianMs,
    metrics: comparisons.cache.metrics,
    comparisons,
    matrix,
    mixed,
    ...(matrix.fallbackMismatches ? { error: 'adaptive-fallback-parity-mismatch' } : {}),
    ...(matrix.cacheMismatches ? { error: 'expanded-cache-parity-mismatch' } : {}),
    ...(parityFailed ? { error: 'surface-parity-mismatch' } : {}),
    ...(cacheFailed ? { error: 'measurement-cache-ineffective' } : {}),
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
    scope.postMessage({ error: 'surface-benchmark-failed', stage, variant: activeVariant });
  }
};
