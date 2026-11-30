import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';

import type { QuestionBank } from '../catalog/types';
import { subscribeStorage } from '../core/useStorageSnapshot';
import { MEMORY_KEY, MEMORY_LABELS, emptyMemoryLedger, validateMemoryLedger } from './ledger';
import { memoryOverview } from './memory-overview';
import { memoryFilterOptions } from './memory-view';
import {
  blankMemoryStats,
  buildMemoryIndex,
  examReadiness,
  memoryDueLabel,
  memoryStatus,
  type MemoryStats,
} from './statistics';

function getSnapshot() {
  try {
    return localStorage.getItem(MEMORY_KEY);
  } catch {
    return undefined;
  }
}

const getServerSnapshot = () => null;

export function useMemorySnapshot() {
  const raw = useSyncExternalStore(subscribeStorage, getSnapshot, getServerSnapshot);

  return useMemo(() => {
    try {
      if (raw === undefined) throw new Error('Storage unavailable');
      const ledger = raw === null ? emptyMemoryLedger() : validateMemoryLedger(JSON.parse(raw));

      return { index: buildMemoryIndex(ledger), error: false };
    } catch {
      return { index: new Map<string, MemoryStats>(), error: true };
    }
  }, [raw]);
}

type MemorySnapshot = ReturnType<typeof useMemorySnapshot> & { now: number };

export const MemoryContext = createContext<MemorySnapshot | null>(null);

export function useMemoryIndex() {
  const snapshot = useContext(MemoryContext);
  if (!snapshot) throw new Error('MemoryProvider is required');
  return snapshot;
}

export function useMemoryNow() {
  return useMemoryIndex().now;
}

export function useMemoryStats(cert: string, id: string, deadline?: number) {
  const { index, error, now } = useMemoryIndex();

  const stats = index.get(cert + ':' + id) || blankMemoryStats();
  const status = memoryStatus(stats, now);

  return {
    error,
    status,
    label: MEMORY_LABELS[status === 'wrong' || status === 'forgotten' ? 'weak' : status],
    right: stats.right,
    wrong: stats.wrong,
    reviewLabel: memoryDueLabel(stats, now),
    readiness: examReadiness(stats, now, deadline),
  };
}

export function useMemoryFilterOptions(
  bank: QuestionBank,
  topic?: string | readonly string[],
  deadline?: number,
) {
  const { index, now } = useMemoryIndex();

  return useMemo(
    () => memoryFilterOptions(index, bank, now, topic, deadline),
    [index, bank, now, topic, deadline],
  );
}

export function useMemoryOverview(bank: QuestionBank, deadline?: number) {
  const { index, now, error } = useMemoryIndex();
  const overview = useMemo(
    () => memoryOverview(index, bank, now, deadline),
    [index, bank, now, deadline],
  );

  return { overview, error };
}
