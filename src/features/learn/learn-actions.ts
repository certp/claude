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
  return produce(clean, (draft) => {
    normalizeDeadline(draft, draft.examDeadline);
    Object.assign(draft, { retry: false, idx: 0, ans: {}, checked: {} });
    Reflect.deleteProperty(draft, 'fullOrder');
    Reflect.deleteProperty(draft, 'size');
    if (filter !== undefined) {
      const selected = effectiveMemoryFilter(filter, draft.examDeadline);
      draft.memoryFilters = selected === 'all' ? [] : [selected];
      Reflect.deleteProperty(draft, 'memoryFilter');
    }
    draft.order = learnOrder(bank, draft);
    draft.optionOrders = draft.shuffle ? optionOrders(draft.order, bank) : null;
  });
}

export function changeOrder(
  bank: QuestionBank,
  session: LearnSession,
  rnd: boolean,
  force = false,
): LearnSession {
  if (!force && rnd === session.shuffle && !session.retry) return session;
  return produce(session, (draft) => {
    normalizeDeadline(draft, draft.examDeadline);
    Object.assign(draft, { retry: false, shuffle: rnd, idx: 0 });
    draft.optionOrders = rnd
      ? optionOrders(
          bank.qs.map((q) => q.id),
          bank,
        )
      : null;
    Reflect.deleteProperty(draft, 'fullOrder');
    Reflect.deleteProperty(draft, 'size');
    draft.order = learnOrder(bank, draft, rnd);
  });
}

export function retryWrong(session: LearnSession, grades: QuestionGrades): LearnSession {
  const wrong = session.order.filter((id) => session.checked[id] && !requireGrade(grades, id));
  if (!wrong.length) return session;
  return produce(session, (draft) => {
    if (!draft.retry) draft.fullOrder = draft.order.slice();
    Object.assign(draft, { retry: true, order: wrong, idx: 0 });
    for (const id of wrong) {
      Reflect.deleteProperty(draft.ans, id);
      Reflect.deleteProperty(draft.checked, id);
    }
  });
}

export function exitRetry(session: LearnSession): LearnSession {
  if (!session.retry) return session;
  return produce(session, (draft) => {
    Object.assign(draft, { order: draft.fullOrder ?? draft.order, retry: false, idx: 0 });
    Reflect.deleteProperty(draft, 'fullOrder');
  });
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
