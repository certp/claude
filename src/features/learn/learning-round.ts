import { requireGrade } from '#/catalog/question-reader.ts';
import { validTopic } from '#/catalog/selectors.ts';
import type { LearnSession, QuestionBank, QuestionGrades } from '#/catalog/types.ts';
import { optionOrders } from '#/core/question-session.ts';
import { shuffle } from '#/core/utils.ts';
import { validMemoryTime } from '#/memory/ledger.ts';
import { effectiveMemoryFilter, hasPriorityFilter, learnPool } from '#/memory/memory-view.ts';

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

function learnOrder(bank: QuestionBank, session: LearnSession, rnd = session.shuffle): string[] {
  const filters = selectedMemoryFilters(session);
  const ids = learnPool(bank, selectedDomains(bank, session), filters, session.examDeadline);

  return rnd && !hasPriorityFilter(filters) ? shuffle(ids) : ids;
}

// Build next snapshots in event/application actions, never during rendering.
export function restoreLearningRound(bank: QuestionBank, saved: LearnSession | null): LearnSession {
  const topic = validTopic(bank, saved?.topic),
    memoryFilter = effectiveMemoryFilter(saved?.memoryFilter, saved?.examDeadline);
  // A learning round is a saved snapshot, even for the "all" filter. Do not
  // regenerate it on navigation, bank growth, or a change in memory status.
  // Old size-limited snapshots can resume unchanged; newly generated rounds use the full pool.
  if (saved && Array.isArray(saved.order)) {
    const { examDeadline, fullOrder, ...round } = saved;
    const s: LearnSession = {
      ...round,
      ...(validMemoryTime(examDeadline) ? { examDeadline } : {}),
    };
    let retainedFullOrder = fullOrder;

    const exists = (id: string) => Object.prototype.hasOwnProperty.call(bank.byId, id);

    const original = s.order,
      activeId = original[s.idx || 0];
    if (s.domains) s.domains = selectedDomains(bank, s);
    else s.topic = topic;
    if (s.memoryFilters) s.memoryFilters = selectedMemoryFilters(s);
    else s.memoryFilter = memoryFilter;
    s.order = original.filter(exists);
    if (s.retry && Array.isArray(retainedFullOrder)) {
      retainedFullOrder = retainedFullOrder.filter(exists);
      if (!s.order.length && retainedFullOrder.length) {
        s.order = retainedFullOrder.slice();
        s.retry = false;
        retainedFullOrder = undefined;
      }
    } else if (s.retry) {
      s.retry = false;
      retainedFullOrder = undefined;
    }
    // If every saved question was removed, start from the current bank.
    // An intentionally empty filtered round stays empty until a new round.
    if (original.length && !s.order.length) {
      s.order = learnOrder(bank, s);
      s.retry = false;
      retainedFullOrder = undefined;
    }
    const retainedIndex = s.order.indexOf(activeId);
    s.idx =
      retainedIndex >= 0 ? retainedIndex : Math.max(0, Math.min(s.idx || 0, s.order.length - 1));
    s.ans = Object.fromEntries(Object.entries(s.ans || {}).filter(([id]) => exists(id)));
    s.checked = Object.fromEntries(Object.entries(s.checked || {}).filter(([id]) => exists(id)));
    if (retainedFullOrder !== undefined) s.fullOrder = retainedFullOrder;
    if (s.shuffle) {
      const orders = { ...s.optionOrders };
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
    return s;
  }
  const examDeadline = validMemoryTime(saved?.examDeadline) ? saved.examDeadline : undefined;
  const ids = learnPool(bank, topic, memoryFilter, examDeadline),
    random = !!saved?.shuffle;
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

  return next;
}

export function changeExamDeadline(
  session: LearnSession,
  examDeadline?: number,
  now = Date.now(),
): LearnSession {
  const next = { ...session, examDeadline };

  return {
    ...next,
    ...(next.memoryFilters
      ? { memoryFilters: selectedMemoryFilters(next, now) }
      : { memoryFilter: effectiveMemoryFilter(next.memoryFilter, examDeadline, now) }),
  };
}

// A fresh round explicitly owns its settings and progress; legacy size and retry metadata
// do not belong to it. Existing filters and pending journal metadata remain intact.
function regularRound(session: LearnSession): LearnSession {
  const s = session;

  return {
    ...(s.topic === undefined ? {} : { topic: s.topic }),
    ...(s.domains === undefined ? {} : { domains: s.domains }),
    ...(s.memoryFilter === undefined ? {} : { memoryFilter: s.memoryFilter }),
    ...(s.memoryFilters === undefined ? {} : { memoryFilters: s.memoryFilters }),
    ...(s.memoryPending === undefined ? {} : { memoryPending: s.memoryPending }),
    examDeadline: s.examDeadline,
    shuffle: s.shuffle,
    order: s.order,
    idx: 0,
    ans: s.ans,
    checked: s.checked,
    retry: false,
  };
}

export function createLearningRound(
  bank: QuestionBank,
  session: LearnSession,
  filter?: string,
): LearnSession {
  const round = changeExamDeadline(regularRound(session), session.examDeadline);
  const { memoryFilter: _legacy, ...settings } = round;
  const selected = effectiveMemoryFilter(filter, round.examDeadline);
  const next: LearnSession = {
    ...(filter === undefined ? round : settings),
    ...(filter === undefined ? {} : { memoryFilters: selected === 'all' ? [] : [selected] }),
    ans: {},
    checked: {},
  };
  const order = learnOrder(bank, next);

  return { ...next, order, optionOrders: next.shuffle ? optionOrders(order, bank) : null };
}

export function changeOrder(
  bank: QuestionBank,
  session: LearnSession,
  random: boolean,
  force = false,
): LearnSession {
  if (!force && random === session.shuffle && !session.retry) return session;
  const round = changeExamDeadline(regularRound(session), session.examDeadline);

  return {
    ...round,
    shuffle: random,
    order: learnOrder(bank, round, random),
    optionOrders: random
      ? optionOrders(
          bank.qs.map((q) => q.id),
          bank,
        )
      : null,
  };
}

export function applyLearningFilters(
  bank: QuestionBank,
  session: LearnSession,
  domains: string[],
  memoryFilters: string[],
): LearnSession {
  const { topic: _topic, memoryFilter: _filter, ...round } = session;

  return changeOrder(bank, { ...round, domains, memoryFilters }, round.shuffle, true);
}

function clearLearningAnswers(session: LearnSession, ids: Set<string>): LearnSession {
  return {
    ...session,
    ans: Object.fromEntries(Object.entries(session.ans).filter(([id]) => !ids.has(id))),
    checked: Object.fromEntries(Object.entries(session.checked).filter(([id]) => !ids.has(id))),
  };
}

export function retryCurrentQuestion(
  session: LearnSession,
  id: string,
  correct: boolean,
): LearnSession | null {
  if (correct || session.order[session.idx] !== id || !session.checked[id]) return null;
  return clearLearningAnswers(session, new Set([id]));
}

export function retryWrong(session: LearnSession, grades: QuestionGrades): LearnSession {
  const s = session;
  const wrong = s.order.filter((id) => s.checked[id] && !requireGrade(grades, id));
  if (!wrong.length) return s;

  return {
    ...clearLearningAnswers(s, new Set(wrong)),
    ...(!s.retry ? { fullOrder: s.order.slice() } : {}),
    retry: true,
    order: wrong,
    idx: 0,
  };
}

export function exitRetry(session: LearnSession): LearnSession {
  if (!session.retry) return session;
  const { fullOrder, ...round } = session;

  return { ...round, order: fullOrder ?? round.order, retry: false, idx: 0 };
}

export function markChecked(session: LearnSession, id: string): LearnSession {
  return { ...session, checked: { ...session.checked, [id]: true } };
}

export function resetLearningRound(bank: QuestionBank, session: LearnSession): LearnSession {
  const s = session;

  return {
    ...(s.domains ? { domains: s.domains } : { topic: s.topic }),
    ...(s.memoryFilters
      ? { memoryFilters: selectedMemoryFilters(s) }
      : { memoryFilter: effectiveMemoryFilter(s.memoryFilter, s.examDeadline) }),
    examDeadline: s.examDeadline,
    shuffle: s.shuffle,
    optionOrders: s.shuffle
      ? optionOrders(
          bank.qs.map((q) => q.id),
          bank,
        )
      : null,
    order: learnOrder(bank, s),
    idx: 0,
    ans: {},
    checked: {},
  };
}
