import { validTopic } from '#/catalog/selectors.ts';
import type { QuestionBank, LearnSession } from '#/catalog/types.ts';
import { optionOrders } from '#/core/question-session.ts';
import { KEY, LS } from '#/core/storage.ts';
import { shuffle } from '#/core/utils.ts';
import { validMemoryTime } from '#/memory/ledger.ts';
import { effectiveMemoryFilter, hasPriorityFilter, learnPool } from '#/memory/memory-view.ts';
import { recoverMemorySession } from '#/memory/session-journal.ts';

export function selectedDomains(
  bank: QuestionBank,
  session: Pick<LearnSession, 'domains' | 'topic'>,
): string[] {
  return [
    ...new Set(
      (session.domains ?? [session.topic ?? '']).map((id) => validTopic(bank, id)).filter(Boolean),
    ),
  ];
}

export function selectedMemoryFilters(session: LearnSession, now = Date.now()): string[] {
  const values = [
    ...new Set(
      (session.memoryFilters ?? [session.memoryFilter ?? 'all']).map((value) =>
        effectiveMemoryFilter(value, session.examDeadline, now),
      ),
    ),
  ];

  return values.includes('all') ? [] : values;
}

function loadLearn(bank: QuestionBank): LearnSession {
  const c = bank.cert;
  const key = KEY(c, 'learn');
  const s = recoverMemorySession(key, LS.get<LearnSession>(key));
  const topic = validTopic(bank, s?.topic),
    memoryFilter = effectiveMemoryFilter(s?.memoryFilter, s?.examDeadline);
  // A learning round is a saved snapshot, even for the "all" filter. Do not
  // regenerate it on navigation, bank growth, or a change in memory status.
  // Old size-limited snapshots can resume unchanged; newly generated rounds use the full pool.
  if (s && Array.isArray(s.order)) {
    const exists = (id: string) => Object.prototype.hasOwnProperty.call(bank.byId, id);

    const original = s.order,
      activeId = original[s.idx || 0];
    if (s.domains) s.domains = selectedDomains(bank, s);
    else s.topic = topic;
    if (!validMemoryTime(s.examDeadline)) Reflect.deleteProperty(s, 'examDeadline');
    if (s.memoryFilters) s.memoryFilters = selectedMemoryFilters(s);
    else s.memoryFilter = memoryFilter;
    s.order = original.filter(exists);
    if (s.retry && Array.isArray(s.fullOrder)) {
      s.fullOrder = s.fullOrder.filter(exists);
      if (!s.order.length && s.fullOrder.length) {
        s.order = s.fullOrder.slice();
        s.retry = false;
        Reflect.deleteProperty(s, 'fullOrder');
      }
    } else if (s.retry) {
      s.retry = false;
      Reflect.deleteProperty(s, 'fullOrder');
    }
    // If every saved question was removed, start from the current bank.
    // An intentionally empty filtered round stays empty until a new round.
    if (original.length && !s.order.length) {
      s.order = learnOrder(bank, s);
      s.retry = false;
      Reflect.deleteProperty(s, 'fullOrder');
    }
    const retainedIndex = s.order.indexOf(activeId);
    s.idx =
      retainedIndex >= 0 ? retainedIndex : Math.max(0, Math.min(s.idx || 0, s.order.length - 1));
    s.ans = s.ans || {};
    s.checked = s.checked || {};
    for (const id of Object.keys(s.ans)) if (!exists(id)) Reflect.deleteProperty(s.ans, id);
    for (const id of Object.keys(s.checked)) if (!exists(id)) Reflect.deleteProperty(s.checked, id);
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
  const examDeadline = validMemoryTime(s?.examDeadline) ? s.examDeadline : undefined;
  const ids = learnPool(bank, topic, memoryFilter, examDeadline),
    random = !!s?.shuffle;
  const order = random && !hasPriorityFilter([memoryFilter]) ? shuffle(ids) : ids;
  const next = {
    shuffle: random,
    memoryFilter,
    examDeadline,
    topic,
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
  const filters = selectedMemoryFilters(session);
  const ids = learnPool(bank, selectedDomains(bank, session), filters, session.examDeadline);

  return rnd && !hasPriorityFilter(filters) ? shuffle(ids) : ids;
}

export { loadLearn, learnOrder };
