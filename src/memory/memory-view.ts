import { topicIds } from '../catalog/selectors.ts';
import type { QuestionBank } from '../catalog/types';
import { readMemoryLedger } from './history.ts';
import { MEMORY_LABELS, memoryFilterValue } from './ledger.ts';
import type { MemoryStats } from './statistics';
import { blankMemoryStats, buildMemoryIndex, memoryStatus, memoryMatches } from './statistics.ts';

function questionMemory(index: ReadonlyMap<string, MemoryStats>, cert: string, id: string) {
  return index.get(cert + ':' + id) || blankMemoryStats();
}

function memoryTag(
  index: ReadonlyMap<string, MemoryStats>,
  cert: string,
  id: string,
  error: boolean,
  now: number,
) {
  const stats = questionMemory(index, cert, id);
  const status = memoryStatus(stats, now);

  return {
    error,
    status,
    label: MEMORY_LABELS[status],
    right: stats.right,
    wrong: stats.wrong,
  };
}

function readMemoryIndex() {
  try {
    return buildMemoryIndex(readMemoryLedger(localStorage, false));
  } catch {
    return new Map<string, MemoryStats>();
  }
}

function learnPool(bank: QuestionBank, topic?: string, filter?: string) {
  const cert = bank.cert;
  const ids = topicIds(bank, topic),
    index = readMemoryIndex(),
    now = Date.now();
  const selected = memoryFilterValue(filter);

  return ids.filter((id) =>
    memoryMatches(index.get(cert + ':' + id) || blankMemoryStats(), selected, now),
  );
}

function memoryFilterOptions(
  index: ReadonlyMap<string, MemoryStats>,
  bank: QuestionBank,
  now: number,
  topic?: string,
) {
  const cert = bank.cert;
  const ids = topicIds(bank, topic);

  return Object.entries(MEMORY_LABELS).map(([value, label]) => {
    const count = ids.filter((id) =>
      memoryMatches(index.get(cert + ':' + id) || blankMemoryStats(), value, now),
    ).length;

    return { value, label: label + ' (' + count + ')' };
  });
}

export { questionMemory, memoryTag, learnPool, memoryFilterOptions };
