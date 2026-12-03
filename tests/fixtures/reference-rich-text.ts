import type { TextRun } from '../../src/catalog/surface-parser.ts';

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



// The input is curated rich HTML, not an executable document. Preserve the supported
// inline styles, paragraph breaks, lists and table cell boundaries without creating DOM.
export function referenceRichTextRuns(html: string): TextRun[] {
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
