import type { QuestionBank, LearnSession, QuestionGrades } from '#/catalog/types.ts';
import { KEY } from '#/core/storage.ts';
import { memoryEvent } from '#/memory/history.ts';
import type { ReportStorageError } from '#/memory/session-journal.ts';
import { ensureMemorySession, saveMemoryTransition } from '#/memory/session-journal.ts';

import { LearningRound } from './learning-round.ts';

export function changeExamDeadline(
  session: LearnSession,
  examDeadline?: number,
  now = Date.now(),
): LearnSession {
  return new LearningRound(session).withDeadline(examDeadline, now);
}

export function checkAnswer(
  bank: QuestionBank,
  session: LearnSession,
  correct: boolean,
  reveal = false,
  report?: ReportStorageError,
): LearnSession | null {
  const cert = bank.cert;
  const id = session.order[session.idx];
  if (!id || session.checked[id] || reveal) return null;
  const q = bank.byId[id],
    selected = session.ans[id] || [];
  if (selected.length !== q.m) return null;
  const key = KEY(cert, 'learn'),
    clean = ensureMemorySession(key, session, report);
  if (!clean) return null;
  const next = new LearningRound(clean).markChecked(id);

  return saveMemoryTransition(key, next, [memoryEvent(cert, id, correct, 'learn')], report);
}

export function newRound(
  bank: QuestionBank,
  session: LearnSession,
  filter?: string,
  report?: ReportStorageError,
): LearnSession | null {
  const clean = ensureMemorySession(KEY(bank.cert, 'learn'), session, report);

  return clean ? new LearningRound(clean).newRound(bank, filter) : null;
}

export function changeOrder(
  bank: QuestionBank,
  session: LearnSession,
  rnd: boolean,
  force = false,
): LearnSession {
  return new LearningRound(session).reorder(bank, rnd, force);
}

export function retryWrong(session: LearnSession, grades: QuestionGrades): LearnSession {
  return new LearningRound(session).retryWrong(grades);
}

export function exitRetry(session: LearnSession): LearnSession {
  return new LearningRound(session).exitRetry();
}

export function resetRound(
  bank: QuestionBank,
  session: LearnSession,
  report?: ReportStorageError,
): LearnSession | null {
  const clean = ensureMemorySession(KEY(bank.cert, 'learn'), session, report);

  return clean ? new LearningRound(clean).reset(bank) : null;
}
