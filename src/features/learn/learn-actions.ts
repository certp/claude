import { produce } from 'immer';

import { requireGrade } from '#/catalog/question-reader.ts';
import type { QuestionBank, LearnSession, QuestionGrades } from '#/catalog/types.ts';
import { optionOrders } from '#/core/question-session.ts';
import { KEY } from '#/core/storage.ts';
import { memoryEvent } from '#/memory/history.ts';
import { effectiveMemoryFilter } from '#/memory/memory-view.ts';
import type { ReportStorageError } from '#/memory/session-journal.ts';
import { ensureMemorySession, saveMemoryTransition } from '#/memory/session-journal.ts';

import { learnOrder, selectedMemoryFilters } from './learn-session.ts';

function normalizeDeadline(draft: LearnSession, examDeadline?: number, now = Date.now()) {
  draft.examDeadline = examDeadline;
  if (draft.memoryFilters) draft.memoryFilters = selectedMemoryFilters(draft, now);
  else draft.memoryFilter = effectiveMemoryFilter(draft.memoryFilter, examDeadline, now);
}

// A deadline edit normalizes filters without changing the saved round.
export function changeExamDeadline(
  session: LearnSession,
  examDeadline?: number,
  now = Date.now(),
): LearnSession {
  return produce(session, (draft) => normalizeDeadline(draft, examDeadline, now));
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
  const next = produce(clean, (draft) => {
    draft.checked[id] = true;
  });

  return saveMemoryTransition(key, next, [memoryEvent(cert, id, correct, 'learn')], report);
}

export function newRound(
  bank: QuestionBank,
  session: LearnSession,
  filter?: string,
  report?: ReportStorageError,
): LearnSession | null {
  const cert = bank.cert;
  const clean = ensureMemorySession(KEY(cert, 'learn'), session, report);
  if (!clean) return null;
  const { fullOrder: _fullOrder, size: _size, ...round } = clean;
  normalizeDeadline(round, round.examDeadline);
  const { memoryFilter: _memoryFilter, ...rest } = round;
  const selected = effectiveMemoryFilter(filter, round.examDeadline);
  const next: LearnSession = {
    ...(filter === undefined ? round : rest),
    ...(filter === undefined ? {} : { memoryFilters: selected === 'all' ? [] : [selected] }),
    retry: false,
    idx: 0,
    ans: {},
    checked: {},
  };
  next.order = learnOrder(bank, next);
  next.optionOrders = next.shuffle ? optionOrders(next.order, bank) : null;

  return next;
}

export function changeOrder(
  bank: QuestionBank,
  session: LearnSession,
  rnd: boolean,
  force = false,
): LearnSession {
  if (!force && rnd === session.shuffle && !session.retry) return session;
  const { fullOrder: _fullOrder, size: _size, ...round } = session;
  const next: LearnSession = { ...round, retry: false, shuffle: rnd, idx: 0 };
  normalizeDeadline(next, next.examDeadline);
  next.optionOrders = rnd
    ? optionOrders(
        bank.qs.map((q) => q.id),
        bank,
      )
    : null;
  next.order = learnOrder(bank, next, rnd);

  return next;
}

export function retryWrong(session: LearnSession, grades: QuestionGrades): LearnSession {
  const wrong = session.order.filter((id) => session.checked[id] && !requireGrade(grades, id));
  if (!wrong.length) return session;
  const retried = new Set(wrong);

  return {
    ...session,
    ...(!session.retry ? { fullOrder: session.order.slice() } : {}),
    retry: true,
    order: wrong,
    idx: 0,
    ans: Object.fromEntries(Object.entries(session.ans).filter(([id]) => !retried.has(id))),
    checked: Object.fromEntries(Object.entries(session.checked).filter(([id]) => !retried.has(id))),
  };
}

export function exitRetry(session: LearnSession): LearnSession {
  if (!session.retry) return session;
  const { fullOrder, ...round } = session;

  return { ...round, order: fullOrder ?? round.order, retry: false, idx: 0 };
}

export function resetRound(
  bank: QuestionBank,
  session: LearnSession,
  report?: ReportStorageError,
): LearnSession | null {
  const cert = bank.cert;
  const clean = ensureMemorySession(KEY(cert, 'learn'), session, report);
  if (!clean) return null;
  const next = {
    ...(clean.domains ? { domains: clean.domains } : { topic: clean.topic }),
    ...(clean.memoryFilters
      ? { memoryFilters: selectedMemoryFilters(clean) }
      : { memoryFilter: effectiveMemoryFilter(clean.memoryFilter, clean.examDeadline) }),
    examDeadline: clean.examDeadline,
    shuffle: clean.shuffle,
    optionOrders: clean.shuffle
      ? optionOrders(
          bank.qs.map((q) => q.id),
          bank,
        )
      : null,
    order: learnOrder(bank, clean),
    idx: 0,
    ans: {},
    checked: {},
  };

  return next;
}
