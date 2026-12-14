import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import type { QuestionRecord } from '../../src/catalog/protected-question-bank.ts';
import type { MarkdownContent } from '../../src/catalog/types.ts';
import { compileMarkdownFragment } from './markdown-runs.ts';
import { parseMarkdownRecord } from './source-record.ts';
import { validateRecordCandidate } from './validate-candidate.ts';

const stage = fileURLToPath(
  new URL('../../questions/migration/markdown/ccao/batch-001/', import.meta.url),
);

type Candidate = ReturnType<typeof parseMarkdownRecord>;

function content(markdown: string): MarkdownContent {
  return { format: 'markdown-v1', runs: compileMarkdownFragment(markdown) };
}

// Only the validated source fields are changed. Use original metadata and tips
// after validation; do not accept untrusted metadata from the Markdown document.
export function compilePilotRecord(original: QuestionRecord, candidate: Candidate): QuestionRecord {
  if (!validateRecordCandidate(original, candidate).passed)
    throw new Error('Markdown pilot failed source validation');

  return {
    ...original,
    questions: Object.fromEntries(
      Object.entries(candidate.questions).map(([locale, question]) => [
        locale,
        {
          stem: content(question.stem),
          choices: Object.fromEntries(
            original.choiceIds.map((key) => [key, content(question.choices[key])]),
          ),
        },
      ]),
    ),
    explanations: Object.fromEntries(
      Object.entries(candidate.explanations).map(([locale, explanation]) => {
        const { html, ...rest } = original.explanations[locale];

        return [
          locale,
          {
            ...rest,
            ...(explanation.markdown === undefined
              ? {}
              : explanation.markdown.trim()
                ? { markdown: content(explanation.markdown) }
                : { html }),
          },
        ];
      }),
    ),
  };
}

// A build must fail rather than silently skip a missing or invalid pilot.
// No intermediate plaintext record files are written.
export function* pilotRecords(records: Iterable<QuestionRecord>) {
  try {
    const manifest = JSON.parse(readFileSync(join(stage, 'manifest.json'), 'utf8'));
    const { certificate, format, ids } = manifest;
    if (
      certificate !== 'ccao' ||
      format !== 'question-markdown-v1' ||
      !Array.isArray(ids) ||
      ids.length !== 3 ||
      new Set(ids).size !== ids.length ||
      !ids.every((id) => typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id))
    )
      throw new Error('Invalid Markdown pilot manifest');
    if (
      !isDeepStrictEqual(
        readdirSync(stage).sort(),
        ['manifest.json', ...ids.map((id) => id + '.md')].sort(),
      )
    )
      throw new Error('Unexpected Markdown pilot files');

    const candidates = new Map<string, Candidate>();
    for (const id of ids) {
      const candidate = parseMarkdownRecord(readFileSync(join(stage, id + '.md'), 'utf8'));
      if (candidate.id !== id) throw new Error('Markdown pilot identity mismatch');
      candidates.set(id, candidate);
    }

    let index = 0;
    for (const original of records) {
      if (index < ids.length && ids[index] !== original.id)
        throw new Error('Unexpected Markdown pilot order');
      const candidate = candidates.get(original.id);
      if (candidate) {
        index++;
        yield compilePilotRecord(original, candidate);
      } else yield original;
    }
    if (index !== ids.length) throw new Error('Missing Markdown pilot records');
  } catch {
    throw new Error('Private Markdown pilot build failed');
  }
}
