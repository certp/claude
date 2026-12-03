import { fileURLToPath } from 'node:url';

import { readQuestions } from '../questions/scripts/assemble-banks.mjs';
import { PREVIEW_BANK, SYNTHETIC_COUNT } from '../src/catalog/bank-profile.ts';
import type { QuestionRecord } from '../src/catalog/protected-question-bank.ts';
import type { CertId } from '../src/catalog/types.ts';
import { syntheticQuestion } from './synthetic-records.ts';

const source = fileURLToPath(new URL('../questions/data/', import.meta.url));

export function readBuildQuestions(cert: CertId): Iterable<QuestionRecord> {
  if (cert !== 'synthetic') return readQuestions(source, cert) as Iterable<QuestionRecord>;
  if (!PREVIEW_BANK) throw new Error('Synthetic preview bank is disabled');

  return Array.from({ length: SYNTHETIC_COUNT }, (_, index) => syntheticQuestion(cert, index));
}
