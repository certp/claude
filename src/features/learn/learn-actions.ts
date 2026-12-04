import type { QuestionBank, LearnSession } from '#/catalog/types.ts';
import { KEY } from '#/core/storage.ts';
import { memoryEvent } from '#/memory/history.ts';
import type { ReportStorageError } from '#/memory/session-journal.ts';
import { ensureMemorySession, saveMemoryTransition } from '#/memory/session-journal.ts';

import { createLearningRound, markChecked, resetLearningRound } from './learning-round.ts';

export { changeExamDeadline, changeOrder, exitRetry, retryWrong } from './learning-round.ts';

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
  const next = markChecked(clean, id);

  return saveMemoryTransition(key, next, [memoryEvent(cert, id, correct, 'learn')], report);
}

export function newRound(
  bank: QuestionBank,
  session: LearnSession,
  filter?: string,
  report?: ReportStorageError,
): LearnSession | null {
  const clean = ensureMemorySession(KEY(bank.cert, 'learn'), session, report);

  return clean ? createLearningRound(bank, clean, filter) : null;
}

export function resetRound(
  bank: QuestionBank,
  session: LearnSession,
  report?: ReportStorageError,
): LearnSession | null {
  const clean = ensureMemorySession(KEY(bank.cert, 'learn'), session, report);

  return clean ? resetLearningRound(bank, clean) : null;
}
