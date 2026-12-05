import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

import type { Element, Root, RootContent } from 'hast';
import rehypeParse from 'rehype-parse';
import rehypeRemark from 'rehype-remark';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import remarkStringify from 'remark-stringify';
import { unified } from 'unified';

import { resolveChoiceReferences } from '../../src/catalog/question-format.ts';
import { compileMarkdownFragment, markdownParser } from './markdown-runs.ts';

const allowed = new Set(
  'p br strong b em i code pre ul ol li blockquote table thead tbody tr th td h1 h2 h3 h4 h5 h6'.split(
    ' ',
  ),
);
const containers = new Set(['ul', 'ol', 'table', 'thead', 'tbody', 'tr']);
const block = new Set(
  'p br pre ul ol li blockquote table thead tbody tr th td h1 h2 h3 h4 h5 h6'.split(' '),
);

type Canonical = string | { tag: string; attrs: [string, unknown][]; children: Canonical[] };

export type BlockReason = 'unsupported' | 'roundtrip' | 'text' | 'references';

type Difference = 'structure' | 'attributes' | 'whitespace' | 'wording';

type WhitespaceLocation = 'edge' | 'interior' | 'unicode' | 'code';

class MigrationBlocked extends Error {
  readonly reason: BlockReason;
  readonly difference?: Difference;
  readonly whitespaceLocation?: WhitespaceLocation;

  constructor(
    reason: BlockReason,
    difference?: Difference,
    whitespaceLocation?: WhitespaceLocation,
  ) {
    super(reason);
    this.reason = reason;
    this.difference = difference;
    this.whitespaceLocation = whitespaceLocation;
  }
}

function normalizeSpace(text: string) {
  return text.replace(/[\t\n\r\f ]+/g, ' ');
}

function childrenOf(
  children: RootContent[],
  parent: string,
  pre: boolean,
  stem: boolean,
): Canonical[] {
  const result: Canonical[] = [];
  for (const node of children) {
    if (node.type === 'text') {
      if (containers.has(parent) && /^ *$/.test(normalizeSpace(node.value))) continue;
      const previous = result.at(-1);
      // HTML collapses leading whitespace following a hard line break.
      const text =
        pre || typeof previous === 'string' || previous?.tag !== 'br'
          ? pre
            ? node.value
            : normalizeSpace(node.value)
          : normalizeSpace(node.value).replace(/^ +/, '');
      if (typeof previous === 'string') result[result.length - 1] = previous + text;
      else if (text) result.push(text);
    } else if (node.type === 'element') {
      // A space immediately before a forced line break has no visible width.
      // Never do this inside preformatted content or for a non-breaking space.
      const previous = result.at(-1);
      if (!pre && node.tagName === 'br' && typeof previous === 'string') {
        result[result.length - 1] = previous.replace(/ +$/, '');
        if (!result.at(-1)) result.pop();
      }
      result.push(canonicalElement(node, pre, stem));
    } else {
      throw new MigrationBlocked('unsupported');
    }
  }

  return result;
}

// Only ordinary HTML whitespace at rendered block edges is insignificant.
function trimBlockEdges(children: Canonical[]): Canonical[] {
  const result = [...children];
  const first = result[0];
  if (typeof first === 'string') {
    result[0] = first.replace(/^ +/, '');
    if (!result[0]) result.shift();
  }
  const last = result.at(-1);
  if (typeof last === 'string') {
    result[result.length - 1] = last.replace(/ +$/, '');
    if (!result.at(-1)) result.pop();
  }

  return result;
}

function canonicalElement(node: Element, pre: boolean, stem: boolean): Canonical {
  const tag = node.tagName === 'b' ? 'strong' : node.tagName === 'i' ? 'em' : node.tagName;
  if (!allowed.has(tag)) throw new MigrationBlocked('unsupported');
  // Only the two authored stem layout markers are representable by the
  // existing Markdown paragraph / hard-break model. They are not content.
  // Other classes, style, and all attributes on choices/explanations remain strict.
  const attrs = Object.entries(node.properties)
    .filter(
      ([key, value]) =>
        !(
          stem &&
          key === 'className' &&
          Array.isArray(value) &&
          value.length === 1 &&
          ((tag === 'p' && value[0] === 'stem-paragraph') ||
            (tag === 'br' && value[0] === 'stem-line'))
        ),
    )
    .sort(([a], [b]) => a.localeCompare(b));
  for (const [key, value] of attrs) {
    if (tag === 'ol' && key === 'start' && Number.isSafeInteger(value) && Number(value) >= 0)
      continue;
    if (
      tag === 'code' &&
      key === 'className' &&
      Array.isArray(value) &&
      value.length === 1 &&
      /^language-[a-zA-Z0-9_+-]+$/.test(String(value[0]))
    )
      continue;
    throw new MigrationBlocked('unsupported');
  }

  const preserve = pre || tag === 'pre';
  const children = childrenOf(node.children, tag, preserve, stem);

  return {
    tag,
    attrs,
    children: !preserve && block.has(tag) ? trimBlockEdges(children) : children,
  };
}

function canonicalRoot(tree: Root, stem = false): Canonical[] {
  const children = childrenOf(tree.children, 'root', false, stem);
  const result: Canonical[] = [];
  let inline: Canonical[] = [];
  for (const [index, child] of children.entries()) {
    if (typeof child === 'string' && /^ *$/.test(child)) {
      const next = children[index + 1];
      if (!inline.length || !next || (typeof next !== 'string' && block.has(next.tag))) continue;
    }
    if (typeof child === 'string' || !block.has(child.tag) || child.tag === 'br') {
      inline.push(child);
      continue;
    }
    if (inline.length) result.push({ tag: 'p', attrs: [], children: trimBlockEdges(inline) });
    inline = [];
    result.push(child);
  }
  if (inline.length) result.push({ tag: 'p', attrs: [], children: trimBlockEdges(inline) });

  return result;
}

function visibleText(node: Canonical): string {
  if (typeof node === 'string') return node;
  if (node.tag === 'br') return '\n';
  const content = node.children.map(visibleText).join('');

  return block.has(node.tag) ? ' ' + content + ' ' : content;
}

function firstDifference(
  left: Canonical[],
  right: Canonical[],
  inCode = false,
): { difference: Difference; whitespaceLocation?: WhitespaceLocation } {
  if (left.length !== right.length) return { difference: 'structure' };
  for (const [index, before] of left.entries()) {
    const after = right[index];
    if (isDeepStrictEqual(before, after)) continue;
    if (typeof before === 'string' && typeof after === 'string') {
      if (before.replace(/\s+/gu, '') !== after.replace(/\s+/gu, ''))
        return { difference: 'wording' };
      let whitespaceLocation: WhitespaceLocation = 'interior';
      if (inCode) whitespaceLocation = 'code';
      else if (before.replace(/[\t\n\r\f ]+/g, '') !== after.replace(/[\t\n\r\f ]+/g, ''))
        whitespaceLocation = 'unicode';
      else if (before.replace(/^ +| +$/g, '') === after.replace(/^ +| +$/g, ''))
        whitespaceLocation = 'edge';

      return { difference: 'whitespace', whitespaceLocation };
    }
    if (typeof before === 'string' || typeof after === 'string' || before.tag !== after.tag)
      return { difference: 'structure' };
    if (!isDeepStrictEqual(before.attrs, after.attrs)) return { difference: 'attributes' };

    return firstDifference(
      before.children,
      after.children,
      inCode || before.tag === 'pre' || before.tag === 'code',
    );
  }

  return { difference: 'structure' };
}

// Preserve Unicode non-breaking spaces through the HTML-to-Markdown
// converter, which can trim them as ordinary whitespace. Work on a fresh AST;
// use a collision-free marker and still require the independent round trip.
function serializeMarkdown(html: string) {
  const converter = unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeRemark)
    .use(remarkGfm)
    .use(remarkStringify);
  const tree = converter.parse(html);
  const serialized = JSON.stringify(tree);
  let marker = '\ue000';
  while (serialized.includes(marker)) marker += '\ue001';

  function protect(node: Root | RootContent) {
    if (node.type === 'text') node.value = node.value.replaceAll('\u00a0', marker);
    if ('children' in node) node.children.forEach(protect);
  }

  protect(tree);

  return String(converter.stringify(converter.runSync(tree))).replaceAll(marker, '\u00a0');
}

function fingerprint(value: string) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

// Read-only candidate generation. No source record is rewritten, and errors
// never include question content. The exact source hash is retained for a
// later, explicitly approved integrity-baseline transition.
function checkMigration(html: string, candidate: () => string, choiceIds?: string[], stem = false) {
  try {
    if (!html.trim() || html.length > 262_144) throw new MigrationBlocked('unsupported');
    const parser = unified().use(rehypeParse, { fragment: true });
    const original = canonicalRoot(parser.parse(html), stem);
    const markdown = candidate();
    if (!markdown.trim() || markdown.length > 262_144) throw new MigrationBlocked('unsupported');
    const reader = markdownParser().use(remarkRehype);
    const roundtrip = canonicalRoot(reader.runSync(reader.parse(markdown)));
    if (!isDeepStrictEqual(original, roundtrip)) {
      const { difference, whitespaceLocation } = firstDifference(original, roundtrip);
      throw new MigrationBlocked('roundtrip', difference, whitespaceLocation);
    }
    let runs;
    try {
      runs = compileMarkdownFragment(markdown);
    } catch {
      throw new MigrationBlocked('unsupported');
    }
    const source = normalizeSpace(original.map(visibleText).join('')).trim();
    const compiled = normalizeSpace(
      runs.map(({ text, decoration }) => (decoration ? ' ' : text)).join(''),
    ).trim();
    if (source !== compiled) throw new MigrationBlocked('text');
    if (
      choiceIds &&
      runs.some(
        ({ text }) =>
          resolveChoiceReferences(
            text,
            choiceIds.map((k) => ({ k })),
          ) === null,
      )
    )
      throw new MigrationBlocked('references');

    return {
      accepted: true as const,
      markdown,
      runs,
      sourceSha256: fingerprint(html),
      semanticSha256: fingerprint(JSON.stringify(original)),
    };
  } catch (error) {
    if (!(error instanceof MigrationBlocked)) throw error;

    return {
      accepted: false as const,
      reason: error.reason,
      difference: error.difference,
      whitespaceLocation: error.whitespaceLocation,
    };
  }
}

// The AI-authored candidate is the input to validation, never regenerated.
export function validateMigrationCandidate(
  html: string,
  markdown: string,
  choiceIds?: string[],
  stem = false,
) {
  return checkMigration(html, () => markdown, choiceIds, stem);
}

// Existing deterministic conversion is an optional drafting/audit aid.
export function migrateHtml(html: string, choiceIds?: string[], stem = false) {
  return checkMigration(html, () => serializeMarkdown(html), choiceIds, stem);
}

// Fixed categories only; never return source tags, class names, attributes or text.
// Multiple categories can apply to one blocked field.
export function migrationFeatures(html: string) {
  const features = new Set<
    'layout' | 'attributes' | 'table' | 'list' | 'code' | 'link' | 'other'
  >();
  const tree = unified().use(rehypeParse, { fragment: true }).parse(html);

  function visit(node: Root | RootContent) {
    if (node.type === 'element') {
      if (['div', 'section', 'span'].includes(node.tagName)) features.add('layout');
      else if (['a', 'img'].includes(node.tagName)) features.add('link');
      else if (!allowed.has(node.tagName)) features.add('other');
      if (['table', 'thead', 'tbody', 'tr', 'th', 'td'].includes(node.tagName))
        features.add('table');
      if (['ol', 'ul', 'li'].includes(node.tagName)) features.add('list');
      if (['pre', 'code'].includes(node.tagName)) features.add('code');
      if (Object.keys(node.properties).length) features.add('attributes');
    } else if (node.type !== 'root' && node.type !== 'text') features.add('other');
    if ('children' in node) node.children.forEach(visit);
  }

  visit(tree);

  return features;
}

// Fixed diagnostics only, never include literal markup, attribute values or text.
export function unsupportedFeatures(html: string) {
  const features = new Set<
    'nbsp' | 'comment' | 'rule' | 'otherTag' | 'className' | 'otherAttribute'
  >();
  const tree = unified().use(rehypeParse, { fragment: true }).parse(html);

  function visit(node: Root | RootContent) {
    if (node.type === 'text' && node.value.includes('\u00a0')) features.add('nbsp');
    if (node.type === 'comment') features.add('comment');
    if (node.type === 'element') {
      if (node.tagName === 'hr') features.add('rule');
      else if (!allowed.has(node.tagName)) features.add('otherTag');
      for (const key of Object.keys(node.properties))
        features.add(key === 'className' ? 'className' : 'otherAttribute');
    }
    if ('children' in node) node.children.forEach(visit);
  }

  visit(tree);

  return features;
}
