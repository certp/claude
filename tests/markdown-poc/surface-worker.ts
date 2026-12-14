import { decodeMarkdownDiagram } from '../../src/catalog/markdown-surface.ts';
import { releaseSurfaceFrame, type SurfaceRequest } from '../../src/catalog/question-surface.ts';
import { renderQuestionSurface } from '../../src/catalog/question-surface.worker.ts';
import type { TextRun } from '../../src/catalog/surface-parser.ts';
import type { QuestionView } from '../../src/catalog/types.ts';

type Input = {
  sections: TextRun[][];
  diagram: Uint8Array<ArrayBuffer>;
  encoded: string;
  width: number;
  dpr: number;
};

const view: QuestionView = {
  id: 'synthetic-markdown-poc',
  topic: 'd1',
  m: 1,
  q: 'stem',
  o: [
    { k: 'a', h: 'choice' },
    { k: 'b', h: 'choice' },
  ],
  a: ['a'],
  e: 'explanation',
};

// Compare the former two-readback composition against the actual optimized renderer.
// Only synthetic fixture data enters this benchmark. Timing is descriptive, not a CI threshold.
async function compareComposition({ sections, encoded, width, dpr }: Input) {
  const markdown = { format: 'markdown-v1' as const, runs: sections[3] };
  const stem = { format: 'markdown-v1' as const, runs: sections[0] };
  const source: QuestionView = { ...view, q: stem, e: markdown };
  const request: SurfaceRequest = {
    section: 'explanation',
    order: ['a', 'b'],
    width,
    dpr,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
    fontFamily: 'sans-serif',
    color: '#18181b',
    selectable: true,
  };
  const original = JSON.stringify(stem.runs);
  for (let iteration = 0; iteration < 2; iteration++) {
    const frame = renderQuestionSurface(source, { ...request, section: 'stem' });
    releaseSurfaceFrame(frame);
  }
  const sourcePreserved = JSON.stringify(stem.runs) === original && stem.runs.length > 0;
  const bitmap = await decodeMarkdownDiagram(encoded, new AbortController().signal);
  const baselineMs: number[] = [];
  const optimizedMs: number[] = [];
  let baselineBytes = 0;
  let optimizedBytes = 0;
  let geometryEqual = true;
  let shapeEqual = true;
  let diagramPainted = true;
  let readbacks = 0;
  try {
    for (let iteration = 0; iteration < 6; iteration++) {
      let start = performance.now();
      const text = renderQuestionSurface(source, request);
      const diagramWidth = Math.min(width, bitmap.width / 2);
      const diagramHeight = (diagramWidth * bitmap.height) / bitmap.width;
      const height = Math.ceil(text.height + request.lineHeight / 2 + diagramHeight);
      const canvas = new OffscreenCanvas(text.pixelWidth, Math.ceil(height * dpr));
      try {
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas unavailable');
        context.putImageData(new ImageData(text.pixels, text.pixelWidth, text.pixelHeight), 0, 0);
        context.scale(dpr, dpr);
        context.drawImage(
          bitmap,
          0,
          text.height + request.lineHeight / 2,
          diagramWidth,
          diagramHeight,
        );
        const baseline = context.getImageData(0, 0, canvas.width, canvas.height).data;
        if (iteration > 0) baselineMs.push(performance.now() - start);
        baselineBytes = text.pixels.byteLength + baseline.byteLength;
        baseline.fill(0);
        readbacks = 0;
        start = performance.now();
        const frame = renderQuestionSurface(
          source,
          request,
          (metric) => {
            if (metric === 'readback') readbacks++;
          },
          undefined,
          { diagram: bitmap },
        );
        try {
          if (iteration > 0) optimizedMs.push(performance.now() - start);
          optimizedBytes = frame.pixels.byteLength;
          geometryEqual &&= JSON.stringify(frame.geometry) === JSON.stringify(text.geometry);
          shapeEqual &&=
            frame.pixelWidth === canvas.width &&
            frame.pixelHeight === canvas.height &&
            frame.textHeight === text.height;
          const boundary = Math.ceil((text.height + request.lineHeight / 2) * dpr);
          const offset = boundary * frame.pixelWidth * 4;
          const pixels = frame.pixels;
          let ink = 0;
          for (let i = offset; i < pixels.length; i += 4) {
            if (pixels[i + 3] > 240 && pixels[i] < 180 && pixels[i + 1] < 180) ink++;
          }
          diagramPainted &&= ink > 20;
        } finally {
          releaseSurfaceFrame(frame);
        }
      } finally {
        releaseSurfaceFrame(text);
        canvas.width = 0;
        canvas.height = 0;
      }
    }

    return {
      baselineMs,
      optimizedMs,
      baselineBytes,
      optimizedBytes,
      geometryEqual,
      shapeEqual,
      diagramPainted,
      readbacks,
      sourcePreserved,
    };
  } finally {
    bitmap.close();
  }
}

async function render(input: Input) {
  const { sections, diagram, width, dpr } = input;
  const benchmark = await compareComposition(input);
  const requests: Pick<SurfaceRequest, 'section' | 'choiceKey'>[] = [
    { section: 'stem' },
    { section: 'choice', choiceKey: 'a' },
    { section: 'choice', choiceKey: 'b' },
    { section: 'explanation' },
  ];
  const frames = requests.map((request, index) =>
    renderQuestionSurface(
      view,
      {
        ...request,
        order: ['a', 'b'],
        width,
        dpr,
        fontSize: 16,
        lineHeight: 24,
        fontWeight: '400',
        fontFamily: 'sans-serif',
        color: '#18181b',
        selectable: true,
      },
      undefined,
      () => sections[index].map((run) => ({ ...run })),
    ),
  );
  const bitmap = await createImageBitmap(new Blob([diagram], { type: 'image/png' }));
  try {
    const diagramWidth = Math.min(width * dpr, bitmap.width);
    const diagramHeight = Math.ceil((diagramWidth * bitmap.height) / bitmap.width);
    const gap = 12 * dpr;
    const height = frames.reduce((sum, frame) => sum + frame.pixelHeight + gap, diagramHeight);
    const canvas = new OffscreenCanvas(Math.ceil(width * dpr), height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    let y = 0;
    for (const frame of frames) {
      const layer = new OffscreenCanvas(frame.pixelWidth, frame.pixelHeight);
      const layerContext = layer.getContext('2d');
      if (!layerContext) throw new Error('Canvas layer unavailable');
      layerContext.putImageData(
        new ImageData(frame.pixels, frame.pixelWidth, frame.pixelHeight),
        0,
        0,
      );
      context.drawImage(layer, 0, y);
      layer.width = 0;
      layer.height = 0;
      y += frame.pixelHeight + gap;
    }
    context.drawImage(bitmap, 0, y, diagramWidth, diagramHeight);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const geometryCounts = frames.map((frame) => frame.geometry?.length ?? 0);
    const result = {
      pixels,
      width: canvas.width,
      height,
      geometryCounts,
      diagramHeight,
      benchmark,
    };
    canvas.width = 0;
    canvas.height = 0;
    return result;
  } finally {
    bitmap.close();
    frames.forEach(releaseSurfaceFrame);
  }
}

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<Input>) => void;
  postMessage: (result: unknown, transfer?: Transferable[]) => void;
};

scope.onmessage = async ({ data }) => {
  try {
    const result = await render(data);
    scope.postMessage(result, [result.pixels.buffer]);
  } catch {
    scope.postMessage({ error: 'synthetic-markdown-render-failed' });
  }
};
