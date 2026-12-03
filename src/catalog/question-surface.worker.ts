import { L } from '#/core/utils.ts';

import { formatQuestionStem, resolveChoiceReferences } from './question-format';
import type {
  CopyRequest,
  GlyphBox,
  QuestionPresentation,
  SurfaceFrame,
  SurfaceRequest,
} from './question-surface';
import type { CertId, DisplayLanguage, QuestionView } from './types';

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
    hasExplanation: !!e?.trim(),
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

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  bull: '•',
  times: '×',
  le: '≤',
  ge: '≥',
  rarr: '→',
  larr: '←',
  copy: '©',
  reg: '®',
};

function decodeEntities(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, key: string) => {
    if (key.startsWith('#')) {
      const point =
        key[1].toLowerCase() === 'x' ? Number.parseInt(key.slice(2), 16) : Number(key.slice(1));

      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point)
        : '\uFFFD';
    }

    return entities[key] ?? original;
  });
}

type TextRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  pre?: boolean;
  decoration?: boolean;
};

// The input is curated rich HTML, not an executable document. Preserve the supported
// inline styles, paragraph breaks, lists and table cell boundaries without creating DOM.
export function richTextRuns(html: string): TextRun[] {
  const runs: TextRun[] = [];
  const stack: string[] = [];
  const lists: { ordered: boolean; index: number }[] = [];
  const block = new Set([
    'p',
    'div',
    'section',
    'blockquote',
    'pre',
    'ul',
    'ol',
    'li',
    'tr',
    'table',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
  ]);

  const push = (text: string, decoration = false) => {
    if (!text) return;
    runs.push({
      text,
      decoration,
      bold: stack.some((tag) => /^(strong|b|th|h[1-6])$/.test(tag)),
      italic: stack.some((tag) => tag === 'em' || tag === 'i'),
      code: stack.some((tag) => tag === 'code' || tag === 'pre'),
      pre: stack.includes('pre'),
    });
  };

  function newline() {
    if (runs.length && !runs[runs.length - 1].text.endsWith('\n')) push('\n');
  }

  for (const token of html.match(/<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>|[^<]+|</g) ?? []) {
    if (token.startsWith('<!--')) continue;
    const tagMatch = /^<(\/?)([a-z][a-z0-9]*)\b/i.exec(token);
    if (!tagMatch) {
      const text = decodeEntities(token);
      push(stack.includes('pre') ? text : text.replace(/\s+/gu, ' '));
      continue;
    }
    const [, closing, rawTag] = tagMatch;
    const tag = rawTag.toLowerCase();
    if (tag === 'br') {
      push('\n');
      continue;
    }
    if (closing) {
      if (block.has(tag)) newline();
      if (tag === 'td' || tag === 'th') push('   |   ', true);
      if (tag === 'ul' || tag === 'ol') lists.pop();
      const index = stack.lastIndexOf(tag);
      if (index >= 0) stack.splice(index);
      continue;
    }
    if (block.has(tag)) newline();
    if (tag === 'ul' || tag === 'ol') lists.push({ ordered: tag === 'ol', index: 0 });
    if (tag === 'li') {
      const list = lists[lists.length - 1];
      push(list?.ordered ? String(++list.index) + '. ' : '• ', true);
    }
    if (!['hr', 'img', 'input', 'wbr', 'meta', 'link'].includes(tag) && !token.endsWith('/>'))
      stack.push(tag);
    if (tag === 'hr') newline();
  }

  return runs;
}

export function contentRuns(
  view: QuestionView,
  request: Pick<SurfaceRequest, 'section' | 'order' | 'choiceKey'>,
): TextRun[] {
  if (request.section === 'stem') return richTextRuns(formatQuestionStem(view.q));
  if (request.section === 'choice') {
    const choice = view.o.find(({ k }) => k === request.choiceKey);
    if (!choice) throw new Error('Unknown choice');
    return richTextRuns(choice.h);
  }
  if (!view.a) throw new Error('Solution not revealed');
  if (request.section === 'explanation') {
    const options = request.order.map((k) => ({ k }));
    const resolved = resolveChoiceReferences(view.e ?? '', options);
    if (resolved === null) throw new Error('Invalid choice references');
    return richTextRuns(resolved);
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
    const boundaries = new Intl.Segmenter().segment(source);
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
    if (!view.a || !view.e?.trim()) throw new Error('Explanation unavailable');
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
  const graphemes = new Intl.Segmenter();
  const words = new Intl.Segmenter(undefined, { granularity: 'word' }).segment(source);
  const result: GlyphBox[] = [];
  for (const fragment of fragments) {
    let left = 0;
    for (const { segment, index } of graphemes.segment(fragment.text)) {
      const start =
        index === 0 && fragment.leadingSpace !== undefined
          ? fragment.leadingSpace
          : fragment.start + index - (fragment.leadingSpace === undefined ? 0 : 1);
      const end =
        index === 0 && fragment.leadingSpace !== undefined
          ? fragment.start
          : start + segment.length;
      const word = words.containing(start);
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
      const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      for (const { segment, index } of segmenter.segment(part)) {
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

export function renderQuestionSurface(view: QuestionView, request: SurfaceRequest): SurfaceFrame {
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
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas context unavailable');
  const runs = contentRuns(view, request);
  const layout = layoutTextRuns(runs, request, (text, font) => {
    context.font = font;
    return context.measureText(text).width;
  });
  const pixelWidth = Math.ceil(width * dpr);
  const pixelHeight = Math.ceil(layout.height * dpr);
  if (pixelHeight > 16384 || pixelWidth * pixelHeight > 16_777_216)
    throw new Error('Protected surface exceeds pixel budget');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  context.scale(dpr, dpr);
  context.fillStyle = color;
  context.textBaseline = 'top';
  for (const fragment of layout.fragments) {
    context.font = fragment.font;
    context.fillText(fragment.text, fragment.x, fragment.y + (lineHeight - fontSize) / 2);
  }
  const geometry = request.selectable
    ? textGeometry(
        layout.fragments,
        runs.map((run) => run.text).join(''),
        lineHeight,
        (text, font) => {
          context.font = font;
          return context.measureText(text).width;
        },
      )
    : undefined;
  // Drop references to transient strings; JavaScript GC does not guarantee zeroization.
  runs.length = 0;
  layout.fragments.length = 0;

  // Synchronous readback avoids relying on cross-thread ImageBitmap/GPU ownership.
  const pixels = context.getImageData(0, 0, pixelWidth, pixelHeight).data;
  canvas.width = 0;
  canvas.height = 0;

  return {
    pixels,
    pixelWidth,
    pixelHeight,
    width,
    height: layout.height,
    ...(geometry ? { geometry } : {}),
  };
}
