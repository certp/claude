import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { QuestionRecord } from '#/catalog/protected-question-bank.ts';
import type { CertId } from '#/catalog/types.ts';

const target = 'synthetic-ccao-0193';
const realPilot =
  process.env.QUESTION_BANK_SOURCE !== 'synthetic' && process.env.QUESTION_MARKDOWN_PILOT === '1'
    ? await import('../tests/markdown-poc/pilot-records.ts')
    : undefined;

export function compileMarkdownPreview() {
  if (process.env.QUESTION_BANK_SOURCE !== 'synthetic') return;
  execFileSync(
    process.execPath,
    [fileURLToPath(new URL('../tests/markdown-poc/preview-compiler.ts', import.meta.url))],
    { stdio: 'inherit' },
  );
}

export function* previewRecords(records: Iterable<QuestionRecord>, cert: CertId) {
  if (cert === 'ccao' && realPilot) {
    yield* realPilot.pilotRecords(records);
    return;
  }
  if (process.env.QUESTION_BANK_SOURCE !== 'synthetic' || cert !== 'ccao') {
    yield* records;
    return;
  }
  const compiled: QuestionRecord = JSON.parse(
    readFileSync(new URL('../data/compiled/markdown-preview.json', import.meta.url), 'utf8'),
  );
  let replaced = false;
  for (const record of records) {
    if (record.id !== target) {
      yield record;
      continue;
    }
    if (
      replaced ||
      compiled.id !== record.id ||
      compiled.domain !== record.domain ||
      compiled.choiceIds.join(',') !== record.choiceIds.join(',') ||
      compiled.correctChoiceIds.join(',') !== record.correctChoiceIds.join(',')
    )
      throw new Error('Invalid Markdown preview metadata');
    replaced = true;
    yield compiled;
  }
  if (!replaced) throw new Error('Missing Markdown preview question');
}
