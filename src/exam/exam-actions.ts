import { requireGrade } from '../catalog/question-reader.ts';
import { examCount } from '../catalog/selectors.ts';
import type {
  CertId,
  DisplayLanguage,
  QuestionBank,
  QuestionGrades,
  ExamSession,
  ExamRunSession,
  ExamIntroSession,
  ExamResultSession,
} from '../catalog/types';
import { optionOrders } from '../core/question-session.ts';
import { KEY } from '../core/storage.ts';
import { memoryEvent } from '../memory/history.ts';
import type { ReportStorageError } from '../memory/session-journal';
import { ensureMemorySession, saveMemoryTransition } from '../memory/session-journal.ts';
import { exSel } from './exam-session.ts';
import { examSelection, scopedExamIds, retryExamIds } from './sampling.ts';

export function startExam(
  bank: QuestionBank,
  session: ExamSession,
  language?: DisplayLanguage,
): ExamRunSession | null {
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
    ...(language ? { language } : {}),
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
  language?: DisplayLanguage,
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
    ...(language ? { language } : {}),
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
  grades: QuestionGrades,
  report?: ReportStorageError,
  submittedAt = Date.now(),
): ExamResultSession | null {
  const cert = bank.cert;
  if (session.phase !== 'run') return null;
  const key = KEY(cert, 'exam'),
    clean = ensureMemorySession(key, session, report);
  if (!clean) return null;
  const wrong = clean.ids.filter((id) => !requireGrade(grades, id));
  const end = Math.max(clean.start, submittedAt),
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
    clean.ids
      .filter((id) => exSel(clean, id).length > 0)
      .map((id) => memoryEvent(cert, id, requireGrade(grades, id), 'exam', end)),
    report,
  );
}
