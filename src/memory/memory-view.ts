import { topicIds } from '../catalog/selectors.ts';
import type { QuestionBank } from '../catalog/types';
import { readMemoryLedger } from './history.ts';
import { MEMORY_LABELS, memoryFilterValue, type MemoryFilter } from './ledger.ts';
import type { MemoryStats } from './statistics';
import { blankMemoryStats, buildMemoryIndex, memoryStatus, memoryMatches } from './statistics.ts';

function learnPool(
  bank: QuestionBank,
  topic?: string | readonly string[],
  filter?: string | readonly string[],
) {
  const ids = topicIds(bank, topic);
  const selected = (typeof filter === 'string' ? [filter] : (filter ?? [])).map(memoryFilterValue);
  if (!selected.length || selected.includes('all')) return ids;
  const now = Date.now();
  try {
    const index = buildMemoryIndex(readMemoryLedger(localStorage, false));

    return ids.filter((id) =>
      selected.some((value) =>
        memoryMatches(index.get(bank.cert + ':' + id) || blankMemoryStats(), value, now),
      ),
    );
  } catch {
    return selected.some((value) => memoryMatches(blankMemoryStats(), value, now)) ? ids : [];
  }
}

function memoryFilterOptions(
  index: ReadonlyMap<string, MemoryStats>,
  bank: QuestionBank,
  now: number,
  topic?: string | readonly string[],
) {
  const ids = topicIds(bank, topic);
  const counts: Record<MemoryFilter, number> = {
    all: ids.length,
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
    if (status === 'wrong' || status === 'forgotten') counts.weak++;
    if (stats.wrong > 0) counts['ever-wrong']++;
  }
  return (Object.keys(MEMORY_LABELS) as MemoryFilter[]).map((value) => ({
    value,
    label: MEMORY_LABELS[value] + ' (' + counts[value] + ')',
  }));
}

export { learnPool, memoryFilterOptions };
