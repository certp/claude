import { requireGrade } from '#/catalog/question-reader.ts';
import { examCount } from '#/catalog/selectors.ts';
import type {
  DisplayLanguage,
  ExamIntroSession,
  ExamResultSession,
  ExamRunSession,
  ExamSession,
  QuestionBank,
  QuestionGrades,
} from '#/catalog/types.ts';
import { optionOrders } from '#/core/question-session.ts';

import { examSelection, retryExamIds, scopedExamIds } from './sampling.ts';

// Exam phase guards live with the transitions, rather than in React handlers.
export function changeExamDomains(session: ExamSession, domains: string[]): ExamSession | null {
  if (session.phase !== 'intro') return null;
  const { topic: _legacy, ...settings } = session;

  return { ...settings, domains };
}

export function changeExamSize(session: ExamSession, size: string): ExamSession | null {
  return session.phase === 'intro' ? { ...session, size } : null;
}

export function clearExamAnswer(session: ExamSession, id: string): ExamSession | null {
  if (session.phase !== 'run') return null;
  const { [id]: _answer, ...ans } = session.ans;

  return { ...session, ans };
}

export function toggleExamFlag(session: ExamSession, id: string): ExamSession | null {
  if (session.phase !== 'run') return null;
  const flags = session.flagged ?? [];

  return {
    ...session,
    flagged: flags.includes(id) ? flags.filter((flag) => flag !== id) : [...flags, id],
  };
}

export function createExamAttempt(
  session: ExamSession,
  bank: QuestionBank,
  language?: DisplayLanguage,
  now = Date.now(),
): ExamRunSession | null {
  const scope = examSelection(bank, session.domains, session.topic);
  const size = session.size || 'OFFICIAL';
  const count = examCount(size, scope.total, bank.cert);
  if (!count) return null;
  const ids = scopedExamIds(bank.cert, count, scope);

  return {
    domains: scope.domains,
    size,
    phase: 'run',
    ...(language ? { language } : {}),
    ids,
    ans: {},
    idx: 0,
    start: now,
    optionOrders: optionOrders(ids, bank),
  };
}

export function createExamRetry(
  session: ExamSession,
  bank: QuestionBank,
  language?: DisplayLanguage,
  now = Date.now(),
): ExamRunSession | null {
  const s = session;
  if (s.phase !== 'result' || !s.wrong?.length) return null;
  const ids = retryExamIds(bank, s.wrong);

  return {
    domains: s.domains,
    size: s.size || '10',
    phase: 'run',
    ...(language ? { language } : {}),
    ids,
    ans: {},
    idx: 0,
    start: now,
    practice: true,
    optionOrders: optionOrders(ids, bank),
  };
}

export function createExamIntro(session: ExamSession): ExamIntroSession {
  return { phase: 'intro', domains: session.domains, size: session.size || 'OFFICIAL' };
}

export function finishExamAttempt(
  session: ExamSession,
  grades: QuestionGrades,
  submittedAt: number,
): ExamResultSession | null {
  const s = session;
  if (s.phase !== 'run') return null;
  const wrong = s.ids.filter((id) => !requireGrade(grades, id));

  return {
    ...s,
    phase: 'result',
    end: Math.max(s.start, submittedAt),
    correct: s.ids.length - wrong.length,
    wrong,
  };
}
