import { QUESTION_COUNTS } from './question-counts.ts';
import { loadWorkerQuestionBank } from './question-worker-client.ts';
import type { CertId, Question, ReadableQuestionBank, SourceQuestionBank } from './types';

export { QUESTION_COUNTS } from './question-counts.ts';

export function isCertId(value: string): value is CertId {
  return Object.hasOwn(QUESTION_COUNTS, value);
}

// Each caller gets a bank value. No mutable global registry or secondary cache.
export function createQuestionBank(cert: CertId, questions: Question[]): SourceQuestionBank {
  const byId: Record<string, Question> = Object.create(null);
  for (const q of questions) {
    if (
      !q ||
      typeof q.id !== 'string' ||
      byId[q.id] ||
      typeof q.q !== 'string' ||
      !Array.isArray(q.o) ||
      !Array.isArray(q.a) ||
      !Array.isArray(q.v?.o) ||
      q.v.o.length !== q.o.length ||
      !q.a.every((k) => q.o.some((o) => o.k === k))
    ) {
      throw new Error('Bộ câu hỏi chứa dữ liệu không hợp lệ.');
    }
    byId[q.id] = q;
  }
  return { cert, qs: questions, byId };
}

const questionBanks = {
  ccaf: () => import('virtual:question-bank/ccaf'),
  ccao: () => import('virtual:question-bank/ccao'),
  ccdf: () => import('virtual:question-bank/ccdf'),
  ccap: () => import('virtual:question-bank/ccap'),
};

export async function loadSourceQuestionBank(cert: CertId): Promise<SourceQuestionBank> {
  const { default: bank } = await questionBanks[cert]();
  if (!('qs' in bank) || bank.qs.length !== QUESTION_COUNTS[cert]) {
    throw new Error('Dữ liệu câu hỏi không đầy đủ.');
  }
  return createQuestionBank(cert, bank.qs);
}

export async function loadQuestionBank(cert: CertId): Promise<ReadableQuestionBank> {
  const bank = await loadWorkerQuestionBank(cert);
  if (bank.qs.length !== QUESTION_COUNTS[cert]) throw new Error('Dữ liệu câu hỏi không đầy đủ.');

  return bank;
}
