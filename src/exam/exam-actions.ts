import type {
  CertId,
  QuestionBank,
  ExamSession,
  ExamRunSession,
  ExamIntroSession,
  ExamResultSession,
} from '../catalog/types';
import type { ReportStorageError } from '../memory/session-journal';
import { KEY } from '../core/storage.ts';
import { same } from '../core/utils.ts';
import { optionOrders } from '../core/question-session.ts';
import { examCount } from '../catalog/selectors.ts';
import { examSelection, scopedExamIds, retryExamIds } from './sampling.ts';
import { exSel } from './exam-session.ts';
import { ensureMemorySession, saveMemoryTransition } from '../memory/session-journal.ts';
import { examMemoryEvents } from '../memory/history.ts';

export function startExam(bank: QuestionBank, session: ExamSession): ExamRunSession | null {
  const cert = bank.cert;
  const scope = examSelection(bank, session.domains, session.topic);
  const size = session.size || 'OFFICIAL';
  const count = examCount(size, scope.total, cert);
  if (!count) return null;
  const ids = scopedExamIds(cert, count, scope);
  return {
    domains: scope.domains,
    size,
    phase: 'run',
    ids,
    ans: {},
    idx: 0,
    start: Date.now(),
    optionOrders: optionOrders(ids, bank),
  };
}
export function retryExam(
  bank: QuestionBank,
  session: ExamSession,
  report?: ReportStorageError,
): ExamRunSession | null {
  const cert = bank.cert;
  if (session.phase !== 'result' || !session.wrong?.length) return null;
  const clean = ensureMemorySession(KEY(cert, 'exam'), session, report);
  if (!clean) return null;
  const ids = retryExamIds(bank, clean.wrong);
  return {
    domains: clean.domains,
    size: clean.size || '10',
    phase: 'run',
    ids,
    ans: {},
    idx: 0,
    start: Date.now(),
    practice: true,
    optionOrders: optionOrders(ids, bank),
  };
}
export function retakeExam(
  cert: CertId,
  session: ExamSession,
  report?: ReportStorageError,
): ExamIntroSession | null {
  const clean = ensureMemorySession(KEY(cert, 'exam'), session, report);
  if (!clean) return null;
  return { phase: 'intro', domains: clean.domains, size: clean.size || 'OFFICIAL' };
}
export function submitExam(
  bank: QuestionBank,
  session: ExamSession,
  report?: ReportStorageError,
): ExamResultSession | null {
  const cert = bank.cert;
  if (session.phase !== 'run') return null;
  const key = KEY(cert, 'exam'),
    clean = ensureMemorySession(key, session, report);
  if (!clean) return null;
  const wrong = clean.ids.filter((id) => !same(exSel(clean, id), bank.byId[id].a));
  const end = Date.now(),
    next: ExamResultSession = {
      ...clean,
      phase: 'result',
      end,
      correct: clean.ids.length - wrong.length,
      wrong,
    };
  return saveMemoryTransition(
    key,
    next,
    examMemoryEvents(cert, clean.ids, clean.ans, bank.byId, end),
    report,
  );
}
