import type { PhrasingContent, RootContent } from 'mdast';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

import type { TextRun } from '../../src/catalog/surface-parser.ts';

export function markdownParser() {
  return unified().use(remarkParse).use(remarkGfm);
}

type Style = Omit<TextRun, 'text'>;

export function inlineRuns(node: PhrasingContent, style: Style = {}): TextRun[] {
  switch (node.type) {
    case 'text':
      return node.value ? [{ ...style, text: node.value.replace(/\n/g, ' ') }] : [];
    case 'break':
      return [{ ...style, text: '\n' }];
    case 'inlineCode':
      return [{ ...style, text: node.value, code: true }];
    case 'strong':
      return node.children.flatMap((child) => inlineRuns(child, { ...style, bold: true }));
    case 'emphasis':
      return node.children.flatMap((child) => inlineRuns(child, { ...style, italic: true }));
    case 'link': {
      // A literal URL remains text, not a clickable link or a hidden destination.
      const runs = node.children.flatMap((child) => inlineRuns(child, style));
      if (!node.title && runs.map(({ text }) => text).join('') === node.url) return runs;
      throw new Error('Unsupported Markdown link destination');
    }
    default:
      throw new Error('Unsupported inline Markdown');
  }
}

export function blockRuns(node: RootContent, depth = 0): TextRun[] {
  if (depth > 12) throw new Error('Markdown nesting limit');
  switch (node.type) {
    case 'paragraph':
      return node.children.flatMap((child) => inlineRuns(child));
    case 'heading':
      return node.children.flatMap((child) => inlineRuns(child, { bold: true }));
    case 'code':
      if (node.lang === 'mermaid') throw new Error('Unexpected Mermaid block');
      return node.value ? [{ text: node.value, code: true, pre: true }] : [];
    case 'list':
      return node.children.flatMap((item, index) => {
        if (item.checked != null) throw new Error('Unsupported Markdown task list');
        const marker = node.ordered ? (node.start ?? 1) + index + '. ' : '• ';

        return [
          ...(index ? [{ text: '\n' }] : []),
          { text: '  '.repeat(depth) + marker, decoration: true, pre: true },
          ...item.children.flatMap((child, childIndex) => [
            ...(childIndex ? [{ text: '\n' }] : []),
            ...blockRuns(child, depth + 1),
          ]),
        ];
      });
    case 'blockquote':
      return node.children.flatMap((child, index) => [
        ...(index ? [{ text: '\n\n' }] : []),
        { text: '› ', decoration: true },
        ...blockRuns(child, depth + 1),
      ]);
    case 'table':
      if (node.align?.some((alignment) => alignment !== null))
        throw new Error('Unsupported Markdown table alignment');
      return node.children.flatMap((row, rowIndex) => [
        ...(rowIndex ? [{ text: '\n' }] : []),
        ...row.children.flatMap((cell, index) => [
          ...(index ? [{ text: '   |   ', decoration: true }] : []),
          ...cell.children.flatMap((child) => inlineRuns(child, { bold: rowIndex === 0 })),
        ]),
      ]);
    default:
      throw new Error('Unsupported block Markdown');
  }
}

export function compileMarkdownFragment(source: string): TextRun[] {
  if (!source.trim() || source.length > 262_144) throw new Error('Invalid Markdown size');
  const runs = markdownParser()
    .parse(source)
    .children.flatMap((node, index) => [...(index ? [{ text: '\n\n' }] : []), ...blockRuns(node)]);
  if (!runs.some(({ text }) => text.trim())) throw new Error('Empty Markdown fragment');

  return runs;
}
