import { topicIds } from '#/catalog/selectors.ts';
import type { QuestionBank } from '#/catalog/types.ts';

import { readMemoryLedger } from './history.ts';
import { MEMORY_LABELS, memoryFilterValue, type MemoryFilter } from './ledger.ts';
import type { MemoryStats } from './statistics';
import {
  blankMemoryStats,
  buildMemoryIndex,
  examReadiness,
  examReviewPriority,
  memoryDue,
  memoryStatus,
  memoryMatches,
} from './statistics.ts';

function effectiveMemoryFilter(filter: unknown, deadline?: number, now = Date.now()): MemoryFilter {
  const selected = memoryFilterValue(filter);

  return selected === 'exam-risk' && (!deadline || deadline <= now) ? 'focus' : selected;
}

function learnPool(
  bank: QuestionBank,
  topic?: string | readonly string[],
  filter?: string | readonly string[],
  deadline?: number,
) {
  const ids = topicIds(bank, topic);
  const now = Date.now();
  const selected = (typeof filter === 'string' ? [filter] : (filter ?? [])).map((value) =>
    effectiveMemoryFilter(value, deadline, now),
  );
  if (!selected.length || selected.includes('all')) return ids;
  try {
    const index = buildMemoryIndex(readMemoryLedger(localStorage, false));

    const matched = ids.filter((id) =>
      selected.some((value) =>
        memoryMatches(index.get(bank.cert + ':' + id) || blankMemoryStats(), value, now, deadline),
      ),
    );

    if (selected.includes('focus'))
      return matched.sort((a, b) => {
        const first = index.get(bank.cert + ':' + a) || blankMemoryStats();
        const second = index.get(bank.cert + ':' + b) || blankMemoryStats();

        return (
          examReviewPriority(first, now, deadline) - examReviewPriority(second, now, deadline) ||
          first.dueAt - second.dueAt
        );
      });

    return selected.includes('due')
      ? matched.sort(
          (a, b) =>
            (index.get(bank.cert + ':' + a)?.dueAt || Infinity) -
            (index.get(bank.cert + ':' + b)?.dueAt || Infinity),
        )
      : matched;
  } catch {
    return selected.some((value) => memoryMatches(blankMemoryStats(), value, now, deadline))
      ? ids
      : [];
  }
}

function memoryFilterOptions(
  index: ReadonlyMap<string, MemoryStats>,
  bank: QuestionBank,
  now: number,
  topic?: string | readonly string[],
  deadline?: number,
) {
  const ids = topicIds(bank, topic);
  const counts: Record<MemoryFilter, number> = {
    all: ids.length,
    focus: 0,
    'exam-risk': 0,
    due: 0,
    weak: 0,
    'ever-wrong': 0,
    new: 0,
    learning: 0,
    wrong: 0,
    forgotten: 0,
    good: 0,
    stale: 0,
  };
  for (const id of ids) {
    const stats = index.get(bank.cert + ':' + id) || blankMemoryStats();
    const status = memoryStatus(stats, now);
    counts[status]++;
    if (Number.isFinite(examReviewPriority(stats, now, deadline))) counts.focus++;
    if (examReadiness(stats, now, deadline) === 'review') counts['exam-risk']++;
    if (memoryDue(stats, now)) counts.due++;
    if (status === 'wrong' || status === 'forgotten') counts.weak++;
    if (stats.wrong > 0) counts['ever-wrong']++;
  }
  return (Object.keys(MEMORY_LABELS) as MemoryFilter[])
    .filter((value) => value !== 'exam-risk' || (deadline !== undefined && deadline > now))
    .map((value) => ({
      value,
      count: counts[value],
      label: MEMORY_LABELS[value],
    }));
}

export function hasPriorityFilter(filters: readonly string[]) {
  return filters.includes('focus') || filters.includes('due');
}

export { effectiveMemoryFilter, learnPool, memoryFilterOptions };
