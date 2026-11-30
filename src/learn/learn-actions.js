import { KEY } from '../core/storage.js';
import { same } from '../core/utils.js';
import { optionOrders } from '../core/question-session.js';
import { memoryFilterValue } from '../memory/ledger.js';
import { memoryEvent } from '../memory/history.js';
import { ensureMemorySession, saveMemoryTransition } from '../memory/session-journal.js';
import { learnOrder } from './learn-session.js';

export function learnStats(bank, session) {
  let ok = 0,
    ko = 0;
  for (const id of session.order)
    if (session.checked[id]) {
      if (same(session.ans[id] || [], bank.byId[id].a)) ok++;
      else ko++;
    }
  return { ok, ko, left: session.order.length - ok - ko };
}
/** @returns {import('../catalog/types').LearnSession | null} */
export function checkAnswer(bank, session, reveal = false, report) {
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
/** @returns {import('../catalog/types').LearnSession | null} */
export function newRound(bank, session, filter = session.memoryFilter, report) {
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
/** @returns {import('../catalog/types').LearnSession} */
export function changeOrder(bank, session, rnd, force = false) {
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
/** @returns {import('../catalog/types').LearnSession} */
export function retryWrong(bank, session) {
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
/** @returns {import('../catalog/types').LearnSession} */
export function exitRetry(session) {
  if (!session.retry) return session;
  const next = { ...session, order: session.fullOrder, retry: false, idx: 0 };
  delete next.fullOrder;
  return next;
}
/** @returns {import('../catalog/types').LearnSession | null} */
export function resetRound(bank, session, report) {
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
