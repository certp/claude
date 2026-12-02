import type { QuestionRecord } from './protected-question-bank.ts';
import { QUESTION_COUNTS } from './question-counts.ts';
import { loadWorkerQuestionBank } from './question-worker-client.ts';
import type { CertId, ReadableQuestionBank } from './types';

export { QUESTION_COUNTS } from './question-counts.ts';

export function isCertId(value: string): value is CertId {
  return Object.hasOwn(QUESTION_COUNTS, value);
}

const questionBanks = {
  ccaf: () => import('virtual:question-bank/ccaf'),
  ccao: () => import('virtual:question-bank/ccao'),
  ccdf: () => import('virtual:question-bank/ccdf'),
  ccap: () => import('virtual:question-bank/ccap'),
};

export async function loadSourceQuestionBank(cert: CertId) {
  const { default: bank } = await questionBanks[cert]();
  if (!('qs' in bank) || bank.qs.length !== QUESTION_COUNTS[cert]) {
    throw new Error('bank.incomplete');
  }
  const byId: Record<string, QuestionRecord> = Object.fromEntries(bank.qs.map((q) => [q.id, q]));
  if (Object.keys(byId).length !== bank.qs.length) throw new Error('bank.invalid');

  return { cert, qs: bank.qs, byId };
}

export async function loadQuestionBank(cert: CertId): Promise<ReadableQuestionBank> {
  const bank = await loadWorkerQuestionBank(cert);
  if (bank.qs.length !== QUESTION_COUNTS[cert]) throw new Error('bank.incomplete');

  return bank;
}
