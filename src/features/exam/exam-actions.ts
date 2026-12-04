import { requireGrade } from '#/catalog/question-reader.ts';
import type {
  CertId,
  DisplayLanguage,
  QuestionBank,
  QuestionGrades,
  ExamSession,
  ExamRunSession,
  ExamIntroSession,
  ExamResultSession,
} from '#/catalog/types.ts';
import { KEY } from '#/core/storage.ts';
import { memoryEvent } from '#/memory/history.ts';
import type { ReportStorageError } from '#/memory/session-journal.ts';
import { ensureMemorySession, saveMemoryTransition } from '#/memory/session-journal.ts';

import {
  createExamAttempt,
  createExamIntro,
  createExamRetry,
  finishExamAttempt,
} from './exam-session-model.ts';
import { exSel } from './exam-session.ts';

export function startExam(
  bank: QuestionBank,
  session: ExamSession,
  language?: DisplayLanguage,
): ExamRunSession | null {
  return createExamAttempt(session, bank, language);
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

  return createExamRetry(clean, bank, language);
}

export function retakeExam(
  cert: CertId,
  session: ExamSession,
  report?: ReportStorageError,
): ExamIntroSession | null {
  const clean = ensureMemorySession(KEY(cert, 'exam'), session, report);
  if (!clean) return null;
  return createExamIntro(clean);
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
  const next = finishExamAttempt(clean, grades, submittedAt);
  if (!next) return null;

  return saveMemoryTransition(
    key,
    next,
    clean.ids
      .filter((id) => exSel(clean, id).length > 0)
      .map((id) => memoryEvent(cert, id, requireGrade(grades, id), 'exam', next.end)),
    report,
  );
}
