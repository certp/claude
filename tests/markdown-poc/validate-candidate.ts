import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import { validateMigrationCandidate } from './migrate-html.ts';
import { parseMarkdownRecord } from './source-record.ts';

type RecordObject = Record<string, unknown>;

function object(value: unknown): RecordObject {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid candidate record');

  return value as RecordObject;
}

function sameKeys(left: RecordObject, right: RecordObject) {
  return isDeepStrictEqual(Object.keys(left).sort(), Object.keys(right).sort());
}

export function validateRecordCandidate(source: unknown, candidate: unknown) {
  let fields = 0;
  let accepted = 0;
  try {
    const { questions, explanations, ...metadata } = object(source);
    const {
      questions: candidateQuestions,
      explanations: candidateExplanations,
      ...candidateMetadata
    } = object(candidate);
    if (!isDeepStrictEqual(metadata, candidateMetadata)) throw new Error('Changed metadata');
    const keys = metadata.choiceIds;
    if (
      !Array.isArray(keys) ||
      !keys.length ||
      !keys.every((key) => typeof key === 'string') ||
      new Set(keys).size !== keys.length
    )
      throw new Error('Invalid choice IDs');
    const choiceIds: string[] = keys;

    function check(html: unknown, markdown: unknown, stem = false, explanation = false) {
      fields++;
      if (typeof html !== 'string' || typeof markdown !== 'string') return;
      if (!html.trim()) {
        if (explanation && html === markdown) accepted++;
        return;
      }
      const result = validateMigrationCandidate(
        html,
        markdown,
        explanation ? choiceIds : undefined,
        stem,
      );
      if (result.accepted) accepted++;
    }

    const originalQuestions = object(questions);
    const translatedQuestions = object(candidateQuestions);
    if (!sameKeys(originalQuestions, translatedQuestions))
      throw new Error('Changed question locales');
    for (const [locale, value] of Object.entries(originalQuestions)) {
      const before = object(value);
      const after = object(translatedQuestions[locale]);
      if (!sameKeys(before, after)) throw new Error('Changed question fields');
      const { stem, choices, ...rest } = before;
      const { stem: nextStem, choices: nextChoices, ...nextRest } = after;
      if (!isDeepStrictEqual(rest, nextRest)) throw new Error('Changed question metadata');
      check(stem, nextStem, true);
      const beforeChoices = object(choices);
      const afterChoices = object(nextChoices);
      if (
        !sameKeys(beforeChoices, afterChoices) ||
        !isDeepStrictEqual(Object.keys(beforeChoices).sort(), [...keys].sort())
      )
        throw new Error('Changed choices');
      for (const key of keys) check(beforeChoices[key], afterChoices[key]);
    }

    const originalExplanations = object(explanations);
    const translatedExplanations = object(candidateExplanations);
    if (!sameKeys(originalExplanations, translatedExplanations))
      throw new Error('Changed explanation locales');
    for (const [locale, value] of Object.entries(originalExplanations)) {
      const { html, ...rest } = object(value);
      const after = object(translatedExplanations[locale]);
      const { markdown, ...nextRest } = after;
      if (
        !isDeepStrictEqual(rest, nextRest) ||
        Object.hasOwn(object(value), 'html') !== Object.hasOwn(after, 'markdown')
      )
        throw new Error('Changed explanation fields');
      if (Object.hasOwn(object(value), 'html')) check(html, markdown, false, true);
    }

    return { passed: fields > 0 && accepted === fields, fields, accepted };
  } catch {
    return { passed: false, fields, accepted };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 4) throw new Error('Expected two file paths');
    const original: unknown = JSON.parse(readFileSync(process.argv[2], 'utf8'));
    const candidate = parseMarkdownRecord(readFileSync(process.argv[3], 'utf8'));
    const { passed, fields, accepted } = validateRecordCandidate(original, candidate);
    console.log(
      'MARKDOWN_CANDIDATE ' +
        (passed ? 'PASS' : 'BLOCKED') +
        ' fields=' +
        fields +
        ' accepted=' +
        accepted,
    );
    if (!passed) process.exitCode = 1;
  } catch {
    console.error('MARKDOWN_CANDIDATE BLOCKED');
    process.exitCode = 1;
  }
}
