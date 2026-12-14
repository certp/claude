import { L } from '#/core/utils.ts';

import { formatQuestionStem, resolveChoiceReferences } from './question-format';
import type {
  CopyRequest,
  GlyphBox,
  QuestionPresentation,
  SurfaceFrame,
  SurfaceRequest,
} from './question-surface';
import { richTextRuns, type SurfaceProfiler, type TextRun } from './surface-parser';
import type { CertId, DisplayLanguage, QuestionText, QuestionView } from './types';

export { richTextRuns } from './surface-parser';

function hasContent(value: QuestionText | undefined) {
  return typeof value === 'string' ? !!value.trim() : !!value?.runs.length;
}

export function describeQuestion(
  view: QuestionView,
  cert: CertId,
  language: DisplayLanguage,
  explanationLanguage?: DisplayLanguage,
): QuestionPresentation {
  const { id, topic, m, o, a, qualityFlags, e, missingExplanation, tip } = view;

  return {
    id,
    topic,
    m,
    o: o.map(({ k }) => ({ k })),
    kind: 'protected',
    cert,
    language,
    explanationLanguage,
    qualityFlags,
    ...(a ? { a: [...a] } : {}),
    hasExplanation: hasContent(e),
    ...(typeof view.q !== 'string' ? { contentFormat: 'markdown' as const } : {}),
    missingExplanation,
    tipInfo: tip
      ? {
          caution: tip.kind === 'caution',
          contrast: tip.kind !== 'caution' && !!tip.contrast,
          cues: tip.kind !== 'caution' && !!tip.cues?.length,
        }
      : undefined,
  };
}

// Only the requested content can require the legacy HTML/WASM parser.
export function requiresHtmlParser(view: QuestionView, request: SurfaceRequest | CopyRequest) {
  if (!('section' in request)) {
    return request.copy === 'question'
      ? typeof view.q === 'string' || view.o.some(({ h }) => typeof h === 'string')
      : typeof view.e === 'string';
  }
  if (request.section === 'stem') return typeof view.q === 'string';
  if (request.section === 'choice')
    return typeof view.o.find(({ k }) => k === request.choiceKey)?.h === 'string';
  if (request.section === 'explanation') return typeof view.e === 'string';

  return false;
}

export function contentRuns(
  view: QuestionView,
  request: Pick<SurfaceRequest, 'section' | 'order' | 'choiceKey'>,
  parse: typeof richTextRuns = richTextRuns,
  profile?: SurfaceProfiler,
): TextRun[] {
  if (request.section === 'stem')
    return typeof view.q === 'string' ? parse(formatQuestionStem(view.q), profile) : view.q.runs;
  if (request.section === 'choice') {
    const choice = view.o.find(({ k }) => k === request.choiceKey);
    if (!choice) throw new Error('Unknown choice');
    return typeof choice.h === 'string' ? parse(choice.h, profile) : choice.h.runs;
  }
  if (!view.a) throw new Error('Solution not revealed');
  if (request.section === 'explanation') {
    const options = request.order.map((k) => ({ k }));

    const resolve = (value: string) => {
      const resolved = resolveChoiceReferences(value, options);
      if (resolved === null) throw new Error('Invalid choice references');

      return resolved;
    };

    if (typeof view.e === 'object')
      return view.e.runs.map((run) => ({ ...run, text: resolve(run.text) }));
    return view.e === undefined ? [] : parse(resolve(view.e), profile);
  }
  if (request.section === 'tip') return [{ text: view.tip?.text ?? '' }];
  if (request.section === 'contrast') return [{ text: view.tip?.contrast ?? '' }];
  if (request.section === 'cues')
    return [
      { text: view.tip?.cues?.map((cue) => cue.label || cue.phrase).join(' · ') ?? '', code: true },
    ];

  throw new Error('Invalid surface section');
}

// Copy is an explicit, single-question text projection; never return raw HTML or a full view.
export function copyQuestionContent(view: QuestionView, request: CopyRequest): string {
  const { order } = request;
  if (
    order.length !== view.o.length ||
    new Set(order).size !== order.length ||
    order.some((key) => !view.o.some(({ k }) => k === key))
  )
    throw new Error('Invalid choice order');

  const text = (runs: TextRun[]) =>
    runs
      .map((run) => run.text)
      .join('')
      .trim();

  if (request.copy === 'selection') {
    const source = contentRuns(view, request)
      .map((run) => run.text)
      .join('');
    const boundaries = graphemes().segment(source);
    const { start, end } = request;
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      end <= start ||
      end > source.length ||
      boundaries.containing(start)?.index !== start ||
      (end !== source.length && boundaries.containing(end)?.index !== end)
    )
      throw new Error('Invalid selection range');

    return source.slice(start, end);
  }

  if (request.copy === 'explanation') {
    if (!view.a || !hasContent(view.e)) throw new Error('Explanation unavailable');
    return text(contentRuns(view, { section: 'explanation', order }));
  }

  return [
    text(contentRuns(view, { section: 'stem', order })),
    ...order.map(
      (choiceKey, index) =>
        L(index) + '. ' + text(contentRuns(view, { section: 'choice', choiceKey, order })),
    ),
  ].join('\n\n');
}

// Segmenter instances contain locale rules, not previously segmented question text.
let graphemeSegmenter: Intl.Segmenter | undefined;
let wordSegmenter: Intl.Segmenter | undefined;

function graphemes() {
  return (graphemeSegmenter ??= new Intl.Segmenter());
}

function words() {
  return (wordSegmenter ??= new Intl.Segmenter(undefined, { granularity: 'word' }));
}

type Fragment = {
  text: string;
  font: string;
  x: number;
  y: number;
  start: number;
  leadingSpace?: number;
};

export function textGeometry(
  fragments: Fragment[],
  source: string,
  height: number,
  measure: (text: string, font: string) => number,
): GlyphBox[] {
  const segments = words().segment(source);
  const grapheme = graphemes();
  let previousWord: Intl.SegmentData | undefined;
  let paragraph: GlyphBox['paragraph'] | undefined;
  const result: GlyphBox[] = [];
  for (const fragment of fragments) {
    let left = 0;
    for (const { segment, index } of grapheme.segment(fragment.text)) {
      const start =
        index === 0 && fragment.leadingSpace !== undefined
          ? fragment.leadingSpace
          : fragment.start + index - (fragment.leadingSpace === undefined ? 0 : 1);
      const end =
        index === 0 && fragment.leadingSpace !== undefined
          ? fragment.start
          : start + segment.length;
      if (
        !previousWord ||
        start < previousWord.index ||
        start >= previousWord.index + previousWord.segment.length
      )
        previousWord = segments.containing(start);
      const word = previousWord;
      // Source breaks, not visual wrapping, delimit a selectable paragraph.
      if (!paragraph || start < paragraph.start || start >= paragraph.end) {
        const nextBreak = source.indexOf('\n', end);
        paragraph = {
          start: source.lastIndexOf('\n', start) + 1,
          end: nextBreak === -1 ? source.length : nextBreak,
        };
      }
      const right = Math.max(
        left,
        measure(fragment.text.slice(0, index + segment.length), fragment.font),
      );
      result.push({
        start,
        end,
        x: fragment.x + left,
        y: fragment.y,
        width: right - left,
        height,
        word: word ? { start: word.index, end: word.index + word.segment.length } : { start, end },
        paragraph,
      });
      left = right;
    }
  }

  return result;
}

export function layoutTextRuns(
  runs: TextRun[],
  request: SurfaceRequest,
  measure: (text: string, font: string) => number,
) {
  const fragments: Fragment[] = [];
  const width = request.width;
  const line = request.lineHeight;
  let x = 0;
  let y = 0;
  let pendingSpace: number | undefined;
  let offset = 0;
  for (const run of runs) {
    const weight = run.bold ? '700' : request.fontWeight;
    const font =
      (run.italic || request.fontStyle === 'italic' ? 'italic ' : '') +
      weight +
      ' ' +
      request.fontSize +
      'px ' +
      (run.code ? 'monospace' : request.fontFamily);
    for (const match of run.text.matchAll(/\n|[^\S\n]+|[^\s]+/gu)) {
      const token = match[0];
      const tokenStart = offset + match.index;
      if (token === '\n') {
        x = 0;
        y += line;
        pendingSpace = undefined;
        continue;
      }
      if (/^\s+$/u.test(token) && !run.pre) {
        if (x > 0) pendingSpace ??= tokenStart;
        continue;
      }
      let leadingSpace = pendingSpace;
      let part = (leadingSpace === undefined ? '' : ' ') + token;
      let start = tokenStart;
      pendingSpace = undefined;
      let size = measure(part, font);
      if (x > 0 && x + size > width) {
        x = 0;
        y += line;
        part = run.pre ? token : token.trimStart();
        leadingSpace = undefined;
        start = tokenStart + token.length - part.length;
        size = measure(part, font);
      }
      if (size <= width) {
        fragments.push({ text: part, font, x, y, start, leadingSpace });
        x += size;
        continue;
      }
      // Long code tokens and unbroken words wrap at grapheme boundaries.
      for (const { segment, index } of graphemes().segment(part)) {
        const advance = measure(segment, font);
        if (x > 0 && x + advance > width) {
          x = 0;
          y += line;
        }
        const sourceStart = start + index - (leadingSpace === undefined ? 0 : 1);
        fragments.push({
          text: segment,
          font,
          x,
          y,
          start: index === 0 && leadingSpace !== undefined ? start : sourceStart,
          leadingSpace: index === 0 ? leadingSpace : undefined,
        });
        x += advance;
      }
    }
    offset += run.text.length;
  }
  const height = fragments.length ? fragments[fragments.length - 1].y + line : line;

  return { fragments, height: Math.ceil(height) };
}

export type SurfaceRenderOptions = {
  cacheMetrics?: boolean;
  diagram?: ImageBitmap | OffscreenCanvas;
  diagramWidth?: number;
};

export function renderQuestionSurface(
  view: QuestionView,
  request: SurfaceRequest,
  profile?: SurfaceProfiler,
  parse: typeof richTextRuns = richTextRuns,
  options: SurfaceRenderOptions = {},
): SurfaceFrame {
  const { width, dpr, fontSize, lineHeight, fontWeight, fontFamily, color, order } = request;
  if (
    !Number.isFinite(width) ||
    width < 1 ||
    width > 4096 ||
    !Number.isFinite(dpr) ||
    dpr < 1 ||
    dpr > 3 ||
    !Number.isFinite(fontSize) ||
    fontSize < 8 ||
    fontSize > 48 ||
    !Number.isFinite(lineHeight) ||
    lineHeight < fontSize ||
    lineHeight > 96 ||
    typeof fontWeight !== 'string' ||
    !/^\d{3}$|^normal$|^bold$/.test(fontWeight) ||
    typeof fontFamily !== 'string' ||
    fontFamily.length > 256 ||
    typeof color !== 'string' ||
    color.length > 128 ||
    !Array.isArray(order) ||
    order.length !== view.o.length ||
    new Set(order).size !== order.length ||
    order.some((key) => !view.o.some(({ k }) => k === key))
  )
    throw new Error('Invalid surface layout');
  const canvas = new OffscreenCanvas(1, 1);
  try {
    const context = canvas.getContext('2d', { willReadFrequently: false });
    if (!context) throw new Error('Canvas context unavailable');
    let start = profile ? performance.now() : 0;
    const runs = contentRuns(view, request, parse, profile);
    if (profile) {
      profile('content', performance.now() - start);
      start = performance.now();
    }

    // Cache exact full-string metrics (never approximate grapheme widths by addition).
    // Bound the cache to this render; do not retain question text between requests.
    const cache = new Map<string, Map<string, number>>();
    const cacheMetrics = options.cacheMetrics !== false;
    let entries = 0;
    let currentFont: string | undefined;
    let resolvedFont = '';

    const setFont = (font: string) => {
      if (!cacheMetrics || currentFont !== font) {
        context.font = font;
        currentFont = font;
        if (cacheMetrics) resolvedFont = context.font;
        profile?.('fontAssignments', 1);
      }
    };

    const measure = (text: string, font: string) => {
      setFont(font);
      // A browser can ignore an invalid font assignment. Cache by the actual font,
      // so such requests cannot reuse metrics measured with a different fallback.
      const eligible = cacheMetrics && text.length <= 256;
      const actualFont = eligible ? resolvedFont : '';
      const widths = eligible ? cache.get(actualFont) : undefined;
      const cached = widths?.get(text);
      if (cached !== undefined) {
        profile?.('measureHits', 1);
        return cached;
      }
      profile?.('measureCalls', 1);
      const measured = context.measureText(text).width;
      if (eligible && entries < 2048) {
        if (widths) widths.set(text, measured);
        else cache.set(actualFont, new Map([[text, measured]]));
        entries++;
      }

      return measured;
    };

    const layout = layoutTextRuns(runs, request, measure);
    if (profile) {
      profile('layout', performance.now() - start);
      start = performance.now();
    }
    const bitmap = options.diagram;
    const diagramWidth = bitmap ? Math.min(width, options.diagramWidth ?? bitmap.width / 2) : 0;
    const diagramHeight = bitmap ? (diagramWidth * bitmap.height) / bitmap.width : 0;
    const diagramY = layout.height + lineHeight / 2;
    const height = bitmap ? Math.ceil(diagramY + diagramHeight) : layout.height;
    const pixelWidth = Math.ceil(width * dpr);
    const pixelHeight = Math.ceil(height * dpr);
    if (pixelHeight > 16384 || pixelWidth * pixelHeight > 16_777_216)
      throw new Error('Protected surface exceeds pixel budget');
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    // Resizing resets Canvas state and scaling may affect browser font metrics.
    // Never share measurements between the unscaled layout and drawing contexts.
    cache.clear();
    entries = 0;
    currentFont = undefined;
    context.scale(dpr, dpr);
    context.fillStyle = color;
    context.textBaseline = 'top';
    for (const fragment of layout.fragments) {
      setFont(fragment.font);
      context.fillText(fragment.text, fragment.x, fragment.y + (lineHeight - fontSize) / 2);
    }
    if (bitmap) context.drawImage(bitmap, 0, diagramY, diagramWidth, diagramHeight);
    if (profile) {
      profile('draw', performance.now() - start);
      start = performance.now();
    }
    const geometry = request.selectable
      ? textGeometry(layout.fragments, runs.map((run) => run.text).join(''), lineHeight, measure)
      : undefined;
    if (profile) {
      profile('geometry', performance.now() - start);
      start = performance.now();
    }
    // Drop references to transient strings; JavaScript GC does not guarantee zeroization.
    cache.clear();
    layout.fragments.length = 0;

    // Synchronous readback avoids relying on cross-thread ImageBitmap/GPU ownership.
    const pixels = context.getImageData(0, 0, pixelWidth, pixelHeight).data;
    profile?.('readback', performance.now() - start);

    return {
      pixels,
      pixelWidth,
      pixelHeight,
      width,
      height,
      ...(bitmap ? { textHeight: layout.height } : {}),
      ...(geometry ? { geometry } : {}),
    };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
