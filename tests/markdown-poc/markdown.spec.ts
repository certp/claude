import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';
import { build } from 'vite';

import { diagramDimensions } from '../../src/catalog/markdown-surface.ts';
import { compileQuestion, rasterizeDiagram } from './compiler.ts';
import { compileMultilingualQuestion } from './multilingual.ts';

test('compile one synthetic Markdown question and paint its Mermaid diagram in a worker', async ({
  page,
}, testInfo) => {
  const { sections, diagram } = compileQuestion(
    readFileSync(new URL('./question.md', import.meta.url), 'utf8'),
    ['A', 'B'],
  );
  expect(sections[0].some((run) => run.bold)).toBe(true);
  expect(sections[3].some((run) => run.italic)).toBe(true);

  const { png, labels } = await rasterizeDiagram(page.context(), diagram);
  for (const label of ['Input', 'Valid?', 'Return result', 'Stop', 'Yes', 'No']) {
    expect(labels).toContain(label);
  }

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
        name: 'SyntheticMarkdownSurface',
        formats: ['iife'],
      },
    },
  });
  const outputs = Array.isArray(result) ? result : [result];
  const chunks = outputs.flatMap((output) => ('output' in output ? output.output : []));
  const code = chunks.find((chunk) => chunk.type === 'chunk');
  if (!code || code.type !== 'chunk') throw new Error('Missing synthetic worker');

  await page.route('http://markdown-poc.invalid/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><body><canvas></canvas></body></html>',
    }),
  );
  await page.goto('http://markdown-poc.invalid/');

  for (const width of [320, 760]) {
    const dpr = width === 320 ? 2 : 1;
    await page.setViewportSize({ width: width + 16, height: 900 });

    const metrics = await page.evaluate(
      ({ workerCode, sections, png, encoded, width, dpr }) =>
        new Promise<{
          geometryCounts: number[];
          diagramPainted: boolean;
          textPainted: boolean;
          width: number;
          benchmark: {
            baselineMs: number[];
            optimizedMs: number[];
            baselineBytes: number;
            optimizedBytes: number;
            geometryEqual: boolean;
            shapeEqual: boolean;
            diagramPainted: boolean;
            readbacks: number;
            sourcePreserved: boolean;
          };
        }>((resolve, reject) => {
          const url = URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' }));
          const worker = new Worker(url);

          const finish = () => {
            worker.terminate();
            URL.revokeObjectURL(url);
          };

          worker.onerror = () => {
            finish();
            reject(new Error('Synthetic markdown worker failed'));
          };
          worker.onmessage = ({ data }) => {
            finish();
            try {
              if (data.error) throw new Error('Synthetic markdown render failed');
              const canvas = document.querySelector('canvas');
              if (!canvas) throw new Error('Missing runtime canvas');
              canvas.width = data.width;
              canvas.height = data.height;
              canvas.style.width = width + 'px';
              canvas.style.height = data.height / dpr + 'px';
              const context = canvas.getContext('2d');
              if (!context) throw new Error('Missing runtime context');
              const pixels: Uint8ClampedArray<ArrayBuffer> = data.pixels;
              context.putImageData(new ImageData(pixels, data.width, data.height), 0, 0);
              const boundary = (data.height - data.diagramHeight) * data.width * 4;

              const hasInk = (start: number, end: number) => {
                for (let index = start; index < end; index += 4) {
                  if (pixels[index] < 200 || pixels[index + 1] < 200 || pixels[index + 2] < 200)
                    return true;
                }
                return false;
              };

              resolve({
                geometryCounts: data.geometryCounts,
                diagramPainted: hasInk(boundary, pixels.length),
                textPainted: hasInk(0, boundary),
                width: data.width,
                benchmark: data.benchmark,
              });
              pixels.fill(0);
            } catch (error) {
              reject(error);
            }
          };
          const bytes = Uint8Array.from(png);
          worker.postMessage({ sections, diagram: bytes, encoded, width, dpr }, [bytes.buffer]);
        }),
      {
        workerCode: code.code,
        sections,
        png: Array.from(png),
        encoded: png.toString('base64'),
        width,
        dpr,
      },
    );

    expect(metrics.geometryCounts).toHaveLength(4);
    expect(metrics.geometryCounts.every((count) => count > 0)).toBe(true);
    expect(metrics.diagramPainted).toBe(true);
    expect(metrics.textPainted).toBe(true);
    expect(metrics.width).toBe(width * dpr);
    expect(metrics.benchmark.geometryEqual).toBe(true);
    expect(metrics.benchmark.shapeEqual).toBe(true);
    expect(metrics.benchmark.diagramPainted).toBe(true);
    expect(metrics.benchmark.sourcePreserved).toBe(true);
    expect(metrics.benchmark.readbacks).toBe(1);
    expect(metrics.benchmark.optimizedBytes).toBeLessThan(metrics.benchmark.baselineBytes);
    const performancePath = testInfo.outputPath('markdown-performance-' + width + '.json');
    writeFileSync(performancePath, JSON.stringify(metrics.benchmark, null, 2));
    await testInfo.attach('markdown-performance-' + width, {
      path: performancePath,
      contentType: 'application/json',
    });
    expect(await page.locator('body').innerText()).toBe('');
    await expect(page.locator('svg, img')).toHaveCount(0);
    await testInfo.attach('synthetic-markdown-' + width, {
      body: await page.locator('canvas').screenshot(),
      contentType: 'image/png',
    });
    await page
      .locator('canvas')
      .screenshot({ path: testInfo.outputPath('canvas-' + width + '.png') });
  }
});

test('one multilingual Markdown file compiles independent locale sections and shared metadata', () => {
  const source = readFileSync(new URL('./preview.md', import.meta.url), 'utf8');
  const question = compileMultilingualQuestion(source);
  expect(question.id).toBe('synthetic-ccao-0193');
  expect(question.domain).toBe('d4');
  expect(question.choiceIds).toEqual(['A', 'B', 'C']);
  expect(question.correctChoiceIds).toEqual(['B']);
  expect([...question.locales.keys()]).toEqual(['en', 'vi', 'ja']);
  for (const { sections, diagram } of question.locales.values()) {
    expect(sections).toHaveLength(5);
    expect(sections[0].some((run) => run.bold)).toBe(true);
    expect(diagram).toContain('flowchart TD');
  }
  const fenced = compileMultilingualQuestion(source.replace('flowchart TD', 'flowchart TD\n---'));
  expect(fenced.locales.get('en')?.diagram).toContain('\n---\n');
});

test('multilingual compiler rejects inconsistent metadata and malformed locale boundaries', () => {
  const source = readFileSync(new URL('./preview.md', import.meta.url), 'utf8');
  for (const invalid of [
    source.replace('# vi\n', '# en\n'),
    source.replace('# en\n', '# fr\n'),
    source.replace('\n---\n\n# vi', '\n\n# vi'),
    source.replace('\n---\n\n# vi', '\n***\n\n# vi'),
    source.replace('correctChoiceIds: [B]', 'correctChoiceIds: [Z]'),
    source.replace('choiceIds: [A, B, C]', 'choiceIds: [A, A, C]'),
    source.replace('correctChoiceIds: [B]', 'correctChoiceIds: [B]\ncorrectChoiceIds: [A]'),
    source.replace('## B\n', '## D\n'),
    source.replace('[[choice:B]]', '[[choice:Z]]'),
    source + '\n---\n',
  ]) {
    expect(() => compileMultilingualQuestion(invalid)).toThrow();
  }
});

test('a multilingual source can omit the optional diagram', () => {
  const source = [
    '---',
    'id: synthetic',
    'domain: d1',
    'choiceIds: [A]',
    'correctChoiceIds: [A]',
    '---',
    '',
    '# en',
    '',
    '## Question',
    '',
    'Question?',
    '',
    '## A',
    '',
    'Answer.',
    '',
    '## Explanation',
    '',
    'Correct: [[choice:A]].',
  ].join('\n');
  const compiled = compileMultilingualQuestion(source);
  expect(compiled.locales.get('en')?.diagram).toBe('');
  expect(compiled.locales.get('en')?.sections).toHaveLength(3);
});

test('PNG dimensions and encoded size are bounded before bitmap decoding', () => {
  const header = Buffer.alloc(24);
  Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').copy(header);
  header.writeUInt32BE(320, 16);
  header.writeUInt32BE(200, 20);
  expect(diagramDimensions(header.toString('base64'))).toEqual({ width: 320, height: 200 });
  header.writeUInt32BE(8193, 16);
  expect(() => diagramDimensions(header.toString('base64'))).toThrow();
  header.writeUInt32BE(8192, 16);
  header.writeUInt32BE(8192, 20);
  expect(() => diagramDimensions(header.toString('base64'))).toThrow();
  expect(() => diagramDimensions('a'.repeat(32))).toThrow();
  expect(() => diagramDimensions('a'.repeat(8 * 1024 * 1024 + 1))).toThrow();
});
