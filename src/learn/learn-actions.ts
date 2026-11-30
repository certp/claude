import type { QuestionBank, LearnSession } from '../catalog/types';
import { optionOrders } from '../core/question-session.ts';
import { KEY } from '../core/storage.ts';
import { same } from '../core/utils.ts';
import { memoryEvent } from '../memory/history.ts';
import { memoryFilterValue } from '../memory/ledger.ts';
import type { ReportStorageError } from '../memory/session-journal';
import { ensureMemorySession, saveMemoryTransition } from '../memory/session-journal.ts';
import { learnOrder } from './learn-session.ts';

export function learnStats(bank: QuestionBank, session: LearnSession) {
  let ok = 0,
    ko = 0;
  for (const id of session.order)
    if (session.checked[id]) {
      if (same(session.ans[id] || [], bank.byId[id].a)) ok++;
      else ko++;
    }
  return { ok, ko, left: session.order.length - ok - ko };
}

export function checkAnswer(
  bank: QuestionBank,
  session: LearnSession,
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
  const next = { ...clean, checked: { ...clean.checked, [id]: true } };

  return saveMemoryTransition(
    key,
    next,
    [memoryEvent(cert, id, same(selected, q.a), 'learn')],
    report,
  );
}

export function newRound(
  bank: QuestionBank,
  session: LearnSession,
  filter = session.memoryFilter,
  report?: ReportStorageError,
): LearnSession | null {
  const cert = bank.cert;
  const clean = ensureMemorySession(KEY(cert, 'learn'), session, report);
  if (!clean) return null;
  const next = {
    ...clean,
    memoryFilter: memoryFilterValue(filter),
    retry: false,
    idx: 0,
    ans: {},
    checked: {},
  };
  delete next.fullOrder;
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
    ...session,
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
  next.order = learnOrder(bank, next, rnd);
  return next;
}

export function retryWrong(bank: QuestionBank, session: LearnSession): LearnSession {
  const wrong = session.order.filter(
    (id) => session.checked[id] && !same(session.ans[id] || [], bank.byId[id].a),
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
    topic: clean.topic,
    size: clean.size,
    memoryFilter: clean.memoryFilter,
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
