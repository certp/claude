import type { QuestionBank, LearnSession, QuestionGrades } from '../catalog/types';
import { optionOrders } from '../core/question-session.ts';
import { KEY } from '../core/storage.ts';
import { same } from '../core/utils.ts';
import { memoryEvent } from '../memory/history.ts';
import { effectiveMemoryFilter } from '../memory/memory-view.ts';
import type { ReportStorageError } from '../memory/session-journal';
import { ensureMemorySession, saveMemoryTransition } from '../memory/session-journal.ts';
import { learnOrder, selectedMemoryFilters } from './learn-session.ts';

// A deadline edit normalizes filters without changing the saved round.
export function changeExamDeadline(
  session: LearnSession,
  examDeadline?: number,
  now = Date.now(),
): LearnSession {
  const next = { ...session, examDeadline };
  if (next.memoryFilters) next.memoryFilters = selectedMemoryFilters(next, now);
  else next.memoryFilter = effectiveMemoryFilter(next.memoryFilter, examDeadline, now);

  return next;
}

export function checkAnswer(
  bank: QuestionBank,
  session: LearnSession,
  reveal = false,
  report?: ReportStorageError,
  correct?: boolean,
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
  const next = { ...clean, checked: { ...clean.checked, [id]: true } };

  return saveMemoryTransition(
    key,
    next,
    [memoryEvent(cert, id, correct ?? same(selected, q.a), 'learn')],
    report,
  );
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
  const next = {
    ...changeExamDeadline(clean, clean.examDeadline),
    retry: false,
    idx: 0,
    ans: {},
    checked: {},
  };
  delete next.fullOrder;
  delete next.size;
  if (filter !== undefined) {
    const selected = effectiveMemoryFilter(filter, next.examDeadline);
    next.memoryFilters = selected === 'all' ? [] : [selected];
    delete next.memoryFilter;
  }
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
  const next = {
    ...changeExamDeadline(session, session.examDeadline),
    retry: false,
    shuffle: rnd,
    idx: 0,
    optionOrders: rnd
      ? optionOrders(
          bank.qs.map((q) => q.id),
          bank,
        )
      : null,
  };
  delete next.fullOrder;
  delete next.size;
  next.order = learnOrder(bank, next, rnd);
  return next;
}

export function retryWrong(
  bank: QuestionBank,
  session: LearnSession,
  grades?: QuestionGrades,
): LearnSession {
  const wrong = session.order.filter(
    (id) => session.checked[id] && !(grades?.[id] ?? same(session.ans[id] || [], bank.byId[id].a)),
  );
  if (!wrong.length) return session;
  const next = {
    ...session,
    ans: { ...session.ans },
    checked: { ...session.checked },
    retry: true,
    order: wrong,
    idx: 0,
  };
  if (!session.retry) next.fullOrder = session.order.slice();
  for (const id of wrong) {
    delete next.ans[id];
    delete next.checked[id];
  }
  return next;
}

export function exitRetry(session: LearnSession): LearnSession {
  if (!session.retry) return session;
  const next = { ...session, order: session.fullOrder ?? session.order, retry: false, idx: 0 };
  delete next.fullOrder;
  return next;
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
