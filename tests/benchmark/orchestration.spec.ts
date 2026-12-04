import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';
import { build } from 'vite';

async function bundle(entry: string) {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    build: {
      write: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: fileURLToPath(new URL(entry, import.meta.url)),
        name: 'SyntheticOrchestration',
        formats: ['iife'],
      },
    },
  });
  const outputs = Array.isArray(result) ? result : [result];
  const chunks = outputs.flatMap((output) => ('output' in output ? output.output : []));
  const code = chunks.find((chunk) => chunk.type === 'chunk');
  if (!code || code.type !== 'chunk') throw new Error('Missing orchestration bundle');

  return code.code;
}

test('profile surface transport under synthetic navigation, language and resize bursts', async ({
  page,
  browserName,
}) => {
  const [worker, harness] = await Promise.all([
    bundle('./orchestration-worker.ts'),
    bundle('./orchestration-harness.ts'),
  ]);
  const bytes = readFileSync(
    new URL(
      '../../tools/ci/target/wasm32-unknown-unknown/release/surface_parser.wasm',
      import.meta.url,
    ),
  );
  await page.route('http://orchestration-benchmark.invalid/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Benchmark</title>' }),
  );
  await page.goto('http://orchestration-benchmark.invalid/');
  await page.addScriptTag({ content: harness });

  const metrics = await page.evaluate(
    ({ worker, bytes }) => {
      const scope = globalThis as unknown as {
        runOrchestrationBenchmark: (
          code: string,
          bytes: number[],
        ) => Promise<Record<string, unknown>[]>;
      };

      return scope.runOrchestrationBenchmark(worker, bytes);
    },
    { worker, bytes: Array.from(bytes) },
  );
  console.log('SURFACE_ORCHESTRATION_BENCH ' + browserName + ' ' + JSON.stringify(metrics));
  expect(metrics).toHaveLength(24);
  expect(metrics.filter((result) => result.limit === 'adaptive')).toHaveLength(4);
  for (const result of metrics) {
    expect(result).toMatchObject({ rounds: 4, finalFrames: 20 });
    expect(result.droppedBeforeDispatch).toBeGreaterThanOrEqual(0);
    expect(result.discardedAfterRender).toBeGreaterThanOrEqual(0);
    if (result.workload === 'steady') {
      expect(result).toMatchObject({ submitted: 20, rendered: 20, painted: 20 });
    }
    if (result.limit === 'unlimited') expect(result.droppedBeforeDispatch).toBe(0);
  }
});
