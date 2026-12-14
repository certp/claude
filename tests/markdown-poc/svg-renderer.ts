import { DOMParser } from '@xmldom/xmldom';
import { Canvg, presets } from 'canvg';

import type { SurfaceRequest } from '../../src/catalog/question-surface.ts';
import type { SvgDiagram } from '../../src/catalog/types.ts';
import { validateStaticSvg } from './svg-validation.ts';

export async function renderSvgDiagram(
  input: SvgDiagram,
  request: SurfaceRequest,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const { svg, width, height } = validateStaticSvg(input);
  if (
    !Number.isFinite(request.width) ||
    request.width < 1 ||
    request.width > 4096 ||
    !Number.isFinite(request.dpr) ||
    request.dpr < 1 ||
    request.dpr > 3
  )
    throw new Error('Invalid SVG viewport');
  const logicalWidth = Math.min(width, request.width);
  const pixelWidth = Math.ceil(logicalWidth * request.dpr);
  const pixelHeight = Math.ceil((height * pixelWidth) / width);
  if (pixelWidth * pixelHeight > 16_777_216) throw new Error('SVG pixel budget exceeded');
  const canvas = new OffscreenCanvas(pixelWidth, pixelHeight);
  let success = false;
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Missing SVG canvas');
    const scaled = svg.replace(/<svg\b[^>]*>/, (tag) =>
      tag
        .replace(/\bwidth="[^"]+"/, 'width="' + pixelWidth + '"')
        .replace(/\bheight="[^"]+"/, 'height="' + pixelHeight + '"'),
    );
    const renderer = Canvg.fromString(context, scaled, {
      ...presets.offscreen({ DOMParser }),
      fetch: async () => {
        throw new Error('SVG network disabled');
      },
      createImage: async () => {
        throw new Error('SVG external image disabled');
      },
    });
    try {
      await renderer.render();
      signal.throwIfAborted();
      success = true;

      return { canvas, width: logicalWidth };
    } finally {
      renderer.stop();
    }
  } finally {
    if (!success) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
