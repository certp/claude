type Method = 'native' | 'canvg' | 'resvg';
type Input = {
  svg: string;
  width: number;
  height: number;
  reference: { rgba: string; width: number; height: number };
  wasm: string;
  font?: { bytes: string; family: string };
};

function bytes(encoded: string) {
  return Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
}

async function drawImage(
  context: OffscreenCanvasRenderingContext2D,
  blob: Blob,
  width: number,
  height: number,
) {
  const bitmap = await createImageBitmap(blob);
  try {
    context.drawImage(bitmap, 0, 0, width, height);
  } finally {
    bitmap.close();
  }
}

function scores(reference: Uint8ClampedArray, candidate: Uint8ClampedArray) {
  let error = 0;
  let expectedInk = 0;
  let actualInk = 0;
  let overlap = 0;
  for (let i = 0; i < reference.length; i += 4) {
    const expected = reference[i] < 180 && reference[i + 1] < 180 && reference[i + 2] < 180;
    const actual = candidate[i] < 180 && candidate[i + 1] < 180 && candidate[i + 2] < 180;
    if (expected) expectedInk++;
    if (actual) actualInk++;
    if (expected && actual) overlap++;
    for (let channel = 0; channel < 3; channel++)
      error += Math.abs(reference[i + channel] - candidate[i + channel]);
  }

  return {
    meanAbsoluteError: error / (reference.length * 0.75),
    expectedInk,
    actualInk,
    inkRecall: overlap / Math.max(expectedInk, 1),
    inkPrecision: overlap / Math.max(actualInk, 1),
  };
}

async function render(input: Input) {
  const { svg, width, height, reference, wasm, font } = input;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Missing canvas');
  // The independently decoded PNG control must not depend on the candidate's
  // Blob image decoder. WebKit module workers can fail even on the PNG control.
  const referenceBytes = new Uint8ClampedArray(bytes(reference.rgba));
  const controlCanvas = new OffscreenCanvas(reference.width, reference.height);
  try {
    const controlContext = controlCanvas.getContext('2d');
    if (!controlContext) throw new Error('Missing reference canvas');
    controlContext.putImageData(
      new ImageData(referenceBytes, reference.width, reference.height),
      0,
      0,
    );
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(controlCanvas, 0, 0, width, height);
  } finally {
    referenceBytes.fill(0);
    controlCanvas.width = 0;
    controlCanvas.height = 0;
  }
  const baseline = context.getImageData(0, 0, width, height).data;
  const results = [];
  let wasmInitMs = 0;
  let nativeControl: string;
  try {
    const bitmap = await createImageBitmap(
      new Blob(
        [
          '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="red"/></svg>',
        ],
        { type: 'image/svg+xml' },
      ),
    );
    bitmap.close();
    nativeControl = 'decoded';
  } catch (error) {
    nativeControl = error instanceof Error ? error.name + ': ' + error.message : 'Failed';
  }
  try {
    for (const method of ['native', 'canvg', 'resvg'] as Method[]) {
      // Isolate renderer state and backing store across candidates.
      canvas.width = width;
      canvas.height = height;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      const start = performance.now();
      try {
        // Use explicit intrinsic dimensions for native SVG decoding.
        const scaled = svg.replace(/<svg\b[^>]*>/, (tag) =>
          tag
            .replace(/\bwidth="[^"]+"/, 'width="' + width + '"')
            .replace(/\bheight="[^"]+"/, 'height="' + height + '"'),
        );
        if (method === 'native') {
          await drawImage(context, new Blob([scaled], { type: 'image/svg+xml' }), width, height);
        } else if (method === 'canvg') {
          const { Canvg, presets } = await import('canvg');
          const { DOMParser } = await import('@xmldom/xmldom');
          const renderer = Canvg.fromString(context, scaled, {
            ...presets.offscreen({ DOMParser }),
            fetch: async () => {
              throw new Error('Network disabled');
            },
            createImage: async () => {
              throw new Error('External image disabled');
            },
          });
          try {
            await renderer.render();
          } finally {
            renderer.stop();
          }
        } else {
          if (!font) throw new Error('Local test font unavailable');
          const started = performance.now();
          const { initWasm, Resvg } = await import('@resvg/resvg-wasm');
          const moduleBytes = bytes(wasm);
          try {
            await initWasm(moduleBytes);
          } finally {
            moduleBytes.fill(0);
            wasmInitMs = performance.now() - started;
          }
          const fontBytes = bytes(font.bytes);
          try {
            const renderer = new Resvg(scaled, {
              font: {
                fontBuffers: [fontBytes],
                defaultFontFamily: font.family,
                sansSerifFamily: font.family,
              },
            });
            try {
              const image = renderer.render();
              try {
                const pixels = new Uint8ClampedArray(image.pixels);
                try {
                  context.putImageData(new ImageData(pixels, image.width, image.height), 0, 0);
                } finally {
                  pixels.fill(0);
                }
              } finally {
                image.free();
              }
            } finally {
              renderer.free();
            }
          } finally {
            fontBytes.fill(0);
          }
        }
        const elapsedMs = performance.now() - start;
        const pixels = context.getImageData(0, 0, width, height).data;
        const quality = scores(baseline, pixels);
        results.push({ method, elapsedMs, quality, pixels });
      } catch (error) {
        results.push({
          method,
          error:
            error instanceof Error ? error.name + ': ' + error.message.slice(0, 120) : 'Failed',
        });
      }
    }

    return {
      results,
      wasmInitMs,
      nativeControl,
      control: scores(baseline, baseline),
      reference: baseline,
    };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<Input>) => void;
  postMessage: (result: unknown, transfer?: Transferable[]) => void;
};
scope.onmessage = async ({ data }) => {
  try {
    const report = await render(data);
    scope.postMessage(report, [
      report.reference.buffer,
      ...report.results.flatMap((result) => (result.pixels ? [result.pixels.buffer] : [])),
    ]);
  } catch (error) {
    scope.postMessage({
      error: error instanceof Error ? error.message : 'Synthetic SVG experiment failed',
    });
  }
};
