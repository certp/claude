import type { RootContent } from 'mdast';
import remarkFrontmatter from 'remark-frontmatter';
import { parseDocument } from 'yaml';

import { markdownParser } from './markdown-runs.ts';

const keyPattern = /^[a-zA-Z0-9_-]+$/;
const localePattern = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/;
const allowed = new Set([
  'format',
  'id',
  'domain',
  'choiceIds',
  'correctChoiceIds',
  'qualityFlags',
  'tips',
]);

type Data = Record<string, unknown>;
type Question = { stem: string; choices: Record<string, string> };
type Explanation = { markdown?: string; tip?: unknown };

function object(value: unknown): Data {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid Markdown metadata');

  return value as Data;
}

function keys(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    new Set(value).size === value.length &&
    value.every((key) => typeof key === 'string' && keyPattern.test(key))
  );
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim();
}

function validateTip(value: unknown, choices: string[]) {
  const tip = object(value);
  if (
    Object.keys(tip).some((key) => !['text', 'kind', 'contrast', 'cues'].includes(key)) ||
    !nonempty(tip.text) ||
    (tip.kind !== undefined && !nonempty(tip.kind)) ||
    (tip.contrast !== undefined && typeof tip.contrast !== 'string') ||
    (tip.cues !== undefined &&
      (!Array.isArray(tip.cues) ||
        tip.cues.some((value) => {
          const cue = object(value);

          return (
            Object.keys(cue).some((key) => !['key', 'label', 'phrase'].includes(key)) ||
            !nonempty(cue.phrase) ||
            (cue.key !== undefined &&
              (typeof cue.key !== 'string' || !choices.includes(cue.key))) ||
            (cue.label !== undefined && typeof cue.label !== 'string')
          );
        })))
  )
    throw new Error('Invalid Markdown tip');
}

function metadata(value: string) {
  const doc = parseDocument(value, { uniqueKeys: true });
  if (doc.errors.length || doc.warnings.length) throw new Error('Invalid YAML metadata');
  const data = object(doc.toJS({ maxAliasCount: 0 }));
  const { format, id, domain, choiceIds, correctChoiceIds, qualityFlags, tips } = data;
  if (
    Object.keys(data).some((key) => !allowed.has(key)) ||
    format !== 'question-markdown-v1' ||
    typeof id !== 'string' ||
    !keyPattern.test(id) ||
    !nonempty(domain) ||
    !keys(choiceIds) ||
    choiceIds.some((key) => key === 'Question' || key === 'Explanation') ||
    !keys(correctChoiceIds) ||
    correctChoiceIds.some((key) => !choiceIds.includes(key)) ||
    (qualityFlags !== undefined && (!Array.isArray(qualityFlags) || !qualityFlags.every(nonempty)))
  )
    throw new Error('Invalid Markdown metadata');
  const tipMap = tips === undefined ? {} : object(tips);
  for (const [locale, tip] of Object.entries(tipMap)) {
    if (!localePattern.test(locale)) throw new Error('Invalid tip locale');
    validateTip(tip, choiceIds);
  }

  return { id, domain, choiceIds, correctChoiceIds, qualityFlags, tips: tipMap };
}

function offset(node: RootContent, edge: 'start' | 'end') {
  const value = node.position?.[edge].offset;
  if (value === undefined) throw new Error('Missing Markdown source position');

  return value;
}

function heading(source: string, node: RootContent) {
  if (node.type !== 'heading' || node.children.length !== 1 || node.children[0].type !== 'text')
    throw new Error('Invalid Markdown heading');
  const label = node.children[0].value;
  const raw = source.slice(offset(node, 'start'), offset(node, 'end'));
  if (raw !== '#'.repeat(node.depth) + ' ' + label) throw new Error('Expected exact ATX heading');

  return label;
}

export function parseMarkdownRecord(input: string) {
  if (input.length > 2_097_152) throw new Error('Markdown record size limit');
  const source = input.replace(/\r\n/g, '\n');
  const [frontmatter, ...nodes] = markdownParser().use(remarkFrontmatter).parse(source).children;
  if (frontmatter?.type !== 'yaml') throw new Error('Missing Markdown frontmatter');
  const { tips, qualityFlags, ...shared } = metadata(frontmatter.value);
  const locales = new Map<string, Map<string, string>>();
  let current: Map<string, string> | undefined;
  let active: { label: string; start: number } | undefined;
  let separator = false;

  function finish(end: number) {
    if (!active || !current) return;
    current.set(active.label, source.slice(active.start, end).replace(/^\n+|\n+$/g, ''));
    active = undefined;
  }

  for (const node of nodes) {
    if (node.type === 'thematicBreak') {
      if (
        !current ||
        separator ||
        source.slice(offset(node, 'start'), offset(node, 'end')) !== '---'
      )
        throw new Error('Invalid locale separator');
      finish(offset(node, 'start'));
      separator = true;
      continue;
    }
    if (node.type === 'heading' && node.depth === 1) {
      const locale = heading(source, node);
      if ((current && !separator) || !localePattern.test(locale) || locales.has(locale))
        throw new Error('Invalid or duplicate locale');
      current = new Map();
      locales.set(locale, current);
      separator = false;
      continue;
    }
    if (!current || separator) throw new Error('Expected locale heading');
    if (node.type === 'heading' && node.depth === 2) {
      finish(offset(node, 'start'));
      const label = heading(source, node);
      if (current.has(label)) throw new Error('Duplicate Markdown section');
      active = { label, start: offset(node, 'end') };
      continue;
    }
    if (!active) throw new Error('Content outside Markdown section');
  }
  if (separator || !locales.size) throw new Error('Incomplete Markdown document');
  finish(source.length);

  const questions = new Map<string, Question>();
  const explanations = new Map<string, Explanation>();
  const expected = ['Question', ...shared.choiceIds];
  for (const [locale, sections] of locales) {
    const names = [...sections.keys()];
    const hasExplanation = sections.has('Explanation');
    const questionNames = hasExplanation ? names.slice(0, -1) : names;
    if (hasExplanation && names.at(-1) !== 'Explanation')
      throw new Error('Unexpected explanation position');
    if (questionNames.length) {
      if (
        questionNames.length !== expected.length ||
        questionNames.some((name, i) => name !== expected[i]) ||
        expected.some((name) => !nonempty(sections.get(name)))
      )
        throw new Error('Incomplete or unordered Markdown question');
      questions.set(locale, {
        stem: sections.get('Question')!,
        choices: Object.fromEntries(shared.choiceIds.map((key) => [key, sections.get(key)!])),
      });
    }
    const hasTip = Object.hasOwn(tips, locale);
    if (hasExplanation || hasTip)
      explanations.set(locale, {
        ...(hasExplanation ? { markdown: sections.get('Explanation')! } : {}),
        ...(hasTip ? { tip: tips[locale] } : {}),
      });
    if (!questionNames.length && !hasExplanation && !hasTip)
      throw new Error('Empty Markdown locale');
  }
  if (!questions.size || Object.keys(tips).some((locale) => !locales.has(locale)))
    throw new Error('Invalid Markdown locale coverage');

  return {
    ...shared,
    ...(qualityFlags === undefined ? {} : { qualityFlags }),
    questions: Object.fromEntries(questions),
    explanations: Object.fromEntries(explanations),
  };
}
