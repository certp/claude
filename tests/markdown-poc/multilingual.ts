import type { RootContent } from 'mdast';
import remarkFrontmatter from 'remark-frontmatter';
import { parse } from 'yaml';

import { compileSections } from './compiler.ts';
import { markdownParser } from './markdown-runs.ts';

const safeId = /^[a-zA-Z0-9_-]+$/;
const localePattern = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/;
const metadataKeys = ['id', 'domain', 'choiceIds', 'correctChoiceIds'];
type Metadata = { id: string; domain: string; choiceIds: string[]; correctChoiceIds: string[] };

function validKeys(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    new Set(value).size === value.length &&
    value.every((key) => typeof key === 'string' && safeId.test(key))
  );
}

function metadata(value: unknown): Metadata {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid Markdown metadata');
  const { id, domain, choiceIds, correctChoiceIds } = value as Record<string, unknown>;
  if (
    Object.keys(value).some((key) => !metadataKeys.includes(key)) ||
    typeof id !== 'string' ||
    !safeId.test(id) ||
    typeof domain !== 'string' ||
    !safeId.test(domain) ||
    !validKeys(choiceIds) ||
    choiceIds.some((key) => key === 'Question' || key === 'Explanation') ||
    !validKeys(correctChoiceIds) ||
    correctChoiceIds.some((key) => !choiceIds.includes(key))
  )
    throw new Error('Invalid Markdown metadata');

  return { id, domain, choiceIds, correctChoiceIds };
}

export function compileMultilingualQuestion(source: string) {
  const tree = markdownParser().use(remarkFrontmatter).parse(source);
  const [frontmatter, ...nodes] = tree.children;
  if (frontmatter?.type !== 'yaml') throw new Error('Missing YAML frontmatter');
  const shared = metadata(parse(frontmatter.value, { maxAliasCount: 0 }));
  const locales = new Map<string, RootContent[]>();
  let current: RootContent[] | undefined;
  let separator = false;
  for (const node of nodes) {
    if (node.type === 'thematicBreak') {
      const token = source.slice(node.position?.start.offset, node.position?.end.offset);
      if (!current || separator || token.trim() !== '---')
        throw new Error('Unexpected locale separator');
      separator = true;
      continue;
    }
    if (node.type === 'heading' && node.depth === 1) {
      const label = node.children[0];
      if (
        (current && !separator) ||
        node.children.length !== 1 ||
        label?.type !== 'text' ||
        !localePattern.test(label.value) ||
        locales.has(label.value)
      )
        throw new Error('Invalid or duplicate locale');
      current = [];
      locales.set(label.value, current);
      separator = false;
      continue;
    }
    if (!current || separator) throw new Error('Expected locale heading');
    current.push(node);
  }
  if (separator || !locales.has('en'))
    throw new Error('Missing English locale or trailing separator');

  return {
    ...shared,
    locales: new Map(
      [...locales].map(([locale, content]) => [locale, compileSections(content, shared.choiceIds)]),
    ),
  };
}
