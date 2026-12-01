import {
  decodeProtectedQuestionBank,
  type ProtectedQuestionBank,
} from './protected-question-bank.ts';
import type { CertId, Question, QuestionBank } from './types';

export const QUESTION_COUNTS = Object.freeze({ ccaf: 283, ccao: 193, ccdf: 155, ccap: 113 });

export function isCertId(value: string): value is CertId {
  return Object.hasOwn(QUESTION_COUNTS, value);
}

// Each caller gets a bank value. No mutable global registry or secondary cache.
export function createQuestionBank(cert: CertId, questions: Question[]): QuestionBank {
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

const questionBanks: Record<
  CertId,
  () => Promise<{ default: { qs: Question[] } | ProtectedQuestionBank }>
> = {
  ccaf: () => import('../../data/ccaf.json'),
  ccao: () => import('../../data/ccao.json'),
  ccdf: () => import('../../data/ccdf.json'),
  ccap: () => import('../../data/ccap.json'),
};

export async function loadQuestionBank(cert: CertId): Promise<QuestionBank> {
  const { default: source } = await questionBanks[cert]();
  const bank = 'format' in source ? await decodeProtectedQuestionBank(source, cert) : source;
  if (bank.qs.length !== QUESTION_COUNTS[cert]) {
    throw new Error('Dữ liệu câu hỏi không đầy đủ.');
  }
  return createQuestionBank(cert, bank.qs);
}
