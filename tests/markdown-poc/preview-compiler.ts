import { readFileSync, writeFileSync } from 'node:fs';

import type { QuestionRecord } from '../../src/catalog/protected-question-bank.ts';
import type { TextRun } from '../../src/catalog/surface-parser.ts';
import type { MarkdownContent, SvgDiagram } from '../../src/catalog/types.ts';
import { compileMultilingualQuestion } from './multilingual.ts';
import { compileStaticSvg } from './svg-compiler.ts';

function compileContent(runs: TextRun[], diagram?: SvgDiagram): MarkdownContent {
  return { format: 'markdown-v1', runs, ...(diagram ? { diagram } : {}) };
}

if (process.env.QUESTION_BANK_SOURCE !== 'synthetic')
  throw new Error('Markdown preview requires synthetic source');
const source = compileMultilingualQuestion(
  readFileSync(new URL('./preview.md', import.meta.url), 'utf8'),
);
const { id, domain, choiceIds: choices, correctChoiceIds, locales } = source;
const record: QuestionRecord = JSON.parse(
  readFileSync(new URL('../../questions/data/ccao/' + id + '.json', import.meta.url), 'utf8'),
);
if (
  record.id !== id ||
  record.domain !== domain ||
  record.choiceIds.join(',') !== choices.join(',') ||
  record.correctChoiceIds.join(',') !== correctChoiceIds.join(',') ||
  locales.size !== 3 ||
  !['en', 'vi', 'ja'].every((locale) => locales.has(locale))
)
  throw new Error('Unexpected synthetic preview metadata');
for (const [locale, { sections, diagram }] of locales) {
  const svg = diagram ? compileStaticSvg(diagram) : undefined;
  record.questions[locale] = {
    stem: compileContent(sections[0]),
    choices: Object.fromEntries(
      choices.map((key, index) => [key, compileContent(sections[index + 1])]),
    ),
  };
  record.explanations[locale] = {
    tip: record.explanations[locale]?.tip,
    markdown: compileContent(sections[choices.length + 1], svg),
  };
}

writeFileSync(
  new URL('../../data/compiled/markdown-preview.json', import.meta.url),
  JSON.stringify(record),
);
