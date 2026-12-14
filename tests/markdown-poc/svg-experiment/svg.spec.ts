import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { build } from 'vite';

import { rasterizeDiagram } from '../compiler.ts';
import { compileMultilingualQuestion } from '../multilingual.ts';
import { compileStaticSvg } from '../svg-compiler.ts';
import { validateStaticSvg } from '../svg-validation.ts';

const source = readFileSync(new URL('../preview.md', import.meta.url), 'utf8');
const locales = compileMultilingualQuestion(source).locales;

function testFont(locale: string) {
  try {
    const [path, family] = execFileSync(
      'fc-match',
      ['-f', '%{file}\n%{family}\n', ':lang=' + locale],
      { encoding: 'utf8' },
    )
      .trim()
      .split('\n');
    const font = readFileSync(path);
    if (!family || font.length > 24 * 1024 * 1024) return undefined;

    return { bytes: font.toString('base64'), family: family.split(',')[0] };
  } catch {
    return undefined;
  }
}

for (const [locale, { diagram }] of locales) {
  test('compare isolated SVG Worker candidates for ' + locale, async ({ page }, testInfo) => {
    const { svg, width, height } = compileStaticSvg(diagram);
    const { png } = await rasterizeDiagram(page.context(), diagram);
    const reference = PNG.sync.read(png);
    const font = testFont(locale);
    const wasm = readFileSync(
      new URL('./node_modules/@resvg/resvg-wasm/index_bg.wasm', import.meta.url),
    );
    const result = await build({
      configFile: false,
      define: { 'process.env.NODE_ENV': JSON.stringify('production'), global: 'globalThis' },
      publicDir: false,
      logLevel: 'silent',
      build: {
        write: false,
        minify: false,
        sourcemap: false,
        lib: {
          entry: fileURLToPath(new URL('./worker.ts', import.meta.url)),
          name: 'SvgWorkerExperiment',
          formats: ['es'],
        },
      },
    });
    const outputs = Array.isArray(result) ? result : [result];
    const chunks = outputs.flatMap((output) => ('output' in output ? output.output : []));
    const code = chunks.find((chunk) => chunk.type === 'chunk' && chunk.isEntry);
    if (!code || code.type !== 'chunk') throw new Error('Missing synthetic SVG worker');
    const origin = 'http://svg-experiment.invalid/';
    const scripts = new Map(
      chunks.flatMap((chunk) =>
        chunk.type === 'chunk' ? [[origin + chunk.fileName, chunk.code] as const] : [],
      ),
    );
    // Context routing covers imports made by dedicated workers, not just page requests.
    await page.context().route('**/*', (route) => {
      const url = route.request().url();
      if (url === origin)
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
      const script = scripts.get(url);
      if (script !== undefined)
        return route.fulfill({ contentType: 'text/javascript', body: script });

      return route.abort();
    });
    await page.goto('http://svg-experiment.invalid/');
    for (const dpr of [1, 2]) {
      const pixelWidth = Math.ceil(Math.min(width, 320) * dpr);
      const pixelHeight = Math.ceil((height * pixelWidth) / width);

      const report = await page.evaluate(
        ({ workerUrl, input }) =>
          new Promise<{
            results: {
              method: string;
              elapsedMs?: number;
              quality?: { meanAbsoluteError: number; inkRecall: number; inkPrecision: number };
              error?: string;
            }[];
            control: { meanAbsoluteError: number; expectedInk: number; inkRecall: number };
            wasmInitMs: number;
            nativeControl: string;
          }>((resolve, reject) => {
            const worker = new Worker(workerUrl, { type: 'module' });

            const finish = () => {
              worker.terminate();
            };

            worker.onerror = (event) => {
              finish();
              reject(new Error('SVG worker bundle failed: ' + (event.message || 'Unknown error')));
            };
            worker.onmessage = ({ data }) => {
              finish();
              try {
                if (data.error) throw new Error(data.error);
                document.body.replaceChildren();
                for (const entry of [
                  { method: 'reference', pixels: data.reference },
                  ...data.results,
                ]) {
                  if (!entry.pixels) continue;
                  const canvas = document.createElement('canvas');
                  canvas.width = input.width;
                  canvas.height = input.height;
                  canvas.style.width = input.width / input.dpr + 'px';
                  canvas.style.height = input.height / input.dpr + 'px';
                  canvas.dataset.candidate = entry.method;
                  const context = canvas.getContext('2d');
                  if (!context) throw new Error('Missing screenshot canvas');
                  context.putImageData(
                    new ImageData(entry.pixels, input.width, input.height),
                    0,
                    0,
                  );
                  entry.pixels.fill(0);
                  document.body.append(canvas);
                }
                resolve({
                  results: data.results.map(({ method, elapsedMs, quality, error }) => ({
                    method,
                    elapsedMs,
                    quality,
                    error,
                  })),
                  control: data.control,
                  wasmInitMs: data.wasmInitMs,
                  nativeControl: data.nativeControl,
                });
              } catch (error) {
                reject(error);
              }
            };
            worker.postMessage(input);
          }),
        {
          workerUrl: origin + code.fileName,
          input: {
            svg,
            width: pixelWidth,
            height: pixelHeight,
            dpr,
            reference: {
              rgba: reference.data.toString('base64'),
              width: reference.width,
              height: reference.height,
            },
            wasm: wasm.toString('base64'),
            font,
          },
        },
      );

      // The PNG control must work. Candidate incompatibilities are evidence, not
      // passing compatibility claims; no candidate is selected automatically.
      expect(report.control.expectedInk).toBeGreaterThan(20);
      expect(report.control.meanAbsoluteError).toBe(0);
      expect(report.results.map(({ method }) => method)).toEqual(['native', 'canvg', 'resvg']);
      await expect(page.locator('svg, img')).toHaveCount(0);
      await expect(page.locator('body')).toHaveText('');
      const output = {
        locale,
        dpr,
        pixelWidth,
        pixelHeight,
        svgBytes: Buffer.byteLength(svg),
        svgGzipBytes: gzipSync(svg).byteLength,
        pngBytes: png.byteLength,
        wasmBytes: wasm.byteLength,
        fontBytes: font ? Buffer.from(font.bytes, 'base64').byteLength : 0,
        workerBytes: Buffer.byteLength(code.code),
        candidateBundleBytes: [...scripts.values()].reduce(
          (total, script) => total + Buffer.byteLength(script),
          0,
        ),
        ...report,
      };
      writeFileSync(
        testInfo.outputPath('svg-candidates-' + dpr + '.json'),
        JSON.stringify(output, null, 2),
      );
      console.log('SVG candidate evidence ' + JSON.stringify(output));
      await page.screenshot({
        path: testInfo.outputPath('svg-candidates-' + dpr + '.png'),
        fullPage: true,
      });
    }
  });
}

test('protected SVG validation accepts generated flowcharts and rejects active or external content', () => {
  const diagram = compileStaticSvg('flowchart TD\nA[Input] --> B[Output]');
  expect(validateStaticSvg(diagram)).toEqual(diagram);
  for (const markup of [
    '<script>alert(1)</script>',
    '<foreignObject/>',
    '<image href="https://example.invalid/image.png"/>',
    '<rect onclick="alert(1)"/>',
    '<rect fill="url(https://example.invalid/fill.svg)"/>',
    '<style>@import url(https://example.invalid/style.css)</style>',
  ]) {
    expect(() =>
      validateStaticSvg({ ...diagram, svg: diagram.svg.replace('</svg>', markup + '</svg>') }),
    ).toThrow();
  }
  expect(() => validateStaticSvg({ ...diagram, width: diagram.width + 1 })).toThrow();
  expect(() => validateStaticSvg({ ...diagram, width: 2049 })).toThrow();
});
