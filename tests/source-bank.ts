import { readFileSync } from 'node:fs';

import type { QuestionRecord } from '../src/catalog/protected-question-bank.ts';
import type { Question } from '../src/catalog/types';

// A test-only projection for frozen v6 editorial fingerprints. No production reader uses it.
export function auditQuestion(record: QuestionRecord, explanationLocale: 'en' | 'vi' = 'vi') {
  const { en, vi } = record.questions;
  const explanation = record.explanations[explanationLocale];

  return {
    id: record.id,
    topic: record.domain,
    m: record.correctChoiceIds.length,
    a: record.correctChoiceIds,
    q: en.stem,
    o: record.choiceIds.map((k) => ({ k, h: en.choices[k] })),
    e: explanation?.html,
    tip: explanation?.tip,
    qualityFlags: record.qualityFlags,
    v: {
      q: vi.stem,
      o: record.choiceIds.map((k) => vi.choices[k]),
      ...(explanationLocale === 'en' ? { e: record.explanations.vi?.html } : {}),
    },
  };
}

export function readRecords(cert: string): QuestionRecord[] {
  return JSON.parse(readFileSync(new URL('../data/' + cert + '.json', import.meta.url), 'utf8')).qs;
}

export function readAuditQuestions(cert: string) {
  return readRecords(cert).map((record) => auditQuestion(record, cert === 'ccap' ? 'en' : 'vi'));
}

export function createAuditBank<T extends Question>(cert: string, qs: T[]) {
  return { cert, qs, byId: Object.fromEntries(qs.map((q) => [q.id, q])) };
}
