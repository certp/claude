import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';
import { build } from 'vite';

test('profile synthetic surface rendering in a browser worker', async ({ page, browserName }) => {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    build: {
      write: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: fileURLToPath(new URL('./surface-worker.ts', import.meta.url)),
        name: 'SyntheticSurfaceBenchmark',
        formats: ['iife'],
      },
    },
  });
  const outputs = Array.isArray(result) ? result : [result];
  const chunks = outputs.flatMap((output) => ('output' in output ? output.output : []));
  const code = chunks.find((chunk) => chunk.type === 'chunk');
  if (!code || code.type !== 'chunk') throw new Error('Missing benchmark worker bundle');
  const bytes = readFileSync(
    new URL(
      '../../tools/ci/target/wasm32-unknown-unknown/release/surface_parser.wasm',
      import.meta.url,
    ),
  );
  await page.route('http://surface-benchmark.invalid/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Benchmark</title>' }),
  );
  await page.goto('http://surface-benchmark.invalid/');

  const metrics = await page.evaluate(
    ({ code, bytes }) =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
        const worker = new Worker(url);

        const finish = () => {
          worker.terminate();
          URL.revokeObjectURL(url);
        };

        worker.onmessage = ({ data }) => {
          finish();
          resolve(data);
        };
        worker.onerror = () => {
          finish();
          reject(new Error('Benchmark worker failed'));
        };
        const input = Uint8Array.from(bytes).buffer;
        worker.postMessage(input, [input]);
      }),
    { code: code.code, bytes: Array.from(bytes) },
  );

  // Always emit numeric diagnostics before failing a correctness gate.
  console.log('SURFACE_BROWSER_BENCH ' + browserName + ' ' + JSON.stringify(metrics));
  expect(metrics.error).toBeUndefined();
  expect(metrics.samples).toBe(12);
  for (const key of ['compileMs', 'initMs', 'firstBatchMs', 'tsMedianMs', 'wasmMedianMs']) {
    expect(typeof metrics[key]).toBe('number');
    expect(Number.isFinite(metrics[key])).toBe(true);
  }
  expect(metrics.metrics).toHaveProperty('measureCalls');
  expect(metrics.comparisons).toHaveProperty('cache');
  expect(metrics.comparisons).toHaveProperty('readFrequently');
  expect(metrics.comparisons).toHaveProperty('combined');
  expect(metrics.comparisons).toHaveProperty('typescriptCache');
  expect(metrics.comparisons).toHaveProperty('adaptive');
  expect(metrics.comparisons).toHaveProperty('cropped');
  expect(metrics.matrix).toMatchObject({
    cases: 72,
    cacheMismatches: 0,
    adaptiveFast: 54,
    adaptiveFallback: 18,
    fallbackMismatches: 0,
  });
  expect(metrics.mixed).toMatchObject({ surfaces: 12, rounds: 10 });
  expect(metrics.matrix).toHaveProperty('normalizedRejected');
  expect(metrics.matrix).toHaveProperty('croppedMismatches');
});
