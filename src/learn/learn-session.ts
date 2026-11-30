import { validTopic, countFor } from '../catalog/selectors.ts';
import type { QuestionBank, LearnSession } from '../catalog/types';
import { optionOrders } from '../core/question-session.ts';
import { KEY, LS } from '../core/storage.ts';
import { shuffle } from '../core/utils.ts';
import { memoryFilterValue } from '../memory/ledger.ts';
import { learnPool } from '../memory/memory-view.ts';
import { recoverMemorySession } from '../memory/session-journal.ts';

function loadLearn(bank: QuestionBank): LearnSession {
  const c = bank.cert;
  const key = KEY(c, 'learn');
  const s = recoverMemorySession(key, LS.get<LearnSession>(key));
  const topic = validTopic(bank, s?.topic),
    memoryFilter = memoryFilterValue(s?.memoryFilter);
  // A learning round is a saved snapshot, even for the "all" filter. Do not
  // regenerate it on navigation, bank growth, or a change in memory status.
  if (s && Array.isArray(s.order)) {
    const exists = (id: string) => Object.prototype.hasOwnProperty.call(bank.byId, id);

    const original = s.order,
      activeId = original[s.idx || 0];
    s.topic = topic;
    s.memoryFilter = memoryFilter;
    s.order = original.filter(exists);
    if (s.retry && Array.isArray(s.fullOrder)) {
      s.fullOrder = s.fullOrder.filter(exists);
      if (!s.order.length && s.fullOrder.length) {
        s.order = s.fullOrder.slice();
        s.retry = false;
        delete s.fullOrder;
      }
    } else if (s.retry) {
      s.retry = false;
      delete s.fullOrder;
    }
    // If every saved question was removed, start from the current bank.
    // An intentionally empty filtered round stays empty until "Lượt mới".
    if (original.length && !s.order.length) {
      const ids = learnPool(bank, topic, memoryFilter);
      s.order = (s.shuffle ? shuffle(ids) : ids).slice(0, countFor(s.size, ids.length));
      s.retry = false;
      delete s.fullOrder;
    }
    const retainedIndex = s.order.indexOf(activeId);
    s.idx =
      retainedIndex >= 0 ? retainedIndex : Math.max(0, Math.min(s.idx || 0, s.order.length - 1));
    s.ans = s.ans || {};
    s.checked = s.checked || {};
    for (const id of Object.keys(s.ans)) if (!exists(id)) delete s.ans[id];
    for (const id of Object.keys(s.checked)) if (!exists(id)) delete s.checked[id];
    if (s.shuffle) {
      const orders = s.optionOrders || {};
      for (const id of new Set([...s.order, ...(s.fullOrder || [])])) {
        const n = bank.byId[id].o.length,
          order = orders[id];
        if (
          !Array.isArray(order) ||
          order.length !== n ||
          new Set(order).size !== n ||
          !order.every((i) => Number.isInteger(i) && i >= 0 && i < n)
        )
          orders[id] = optionOrders([id], bank)[id];
      }
      s.optionOrders = orders;
    }
    LS.set(key, s);
    return s;
  }
  const ids = learnPool(bank, topic, memoryFilter),
    random = !!s?.shuffle;
  const order = (random ? shuffle(ids) : ids).slice(0, countFor(s?.size, ids.length));
  const next = {
    shuffle: random,
    memoryFilter,
    topic,
    size: s?.size,
    order,
    idx: 0,
    ans: {},
    checked: {},
    optionOrders: random ? optionOrders(order, bank) : null,
  };
  LS.set(key, next);
  return next;
}

function learnOrder(bank: QuestionBank, session: LearnSession, rnd = session.shuffle): string[] {
  const ids = learnPool(bank, session.topic, session.memoryFilter);

  return (rnd ? shuffle(ids) : ids).slice(0, countFor(session.size, ids.length));
}

export { loadLearn, learnOrder };
