import { useMemo, useSyncExternalStore } from 'react';
import type { QuestionBank } from '../catalog/types';
import { subscribeStorage } from '../core/useStorageSnapshot';
import { MEMORY_KEY, emptyMemoryLedger, validateMemoryLedger } from './ledger';
import { memoryTag, memoryFilterOptions } from './memory-view';
import { buildMemoryIndex, type MemoryStats } from './statistics';

function getSnapshot() {
  try {
    return localStorage.getItem(MEMORY_KEY);
  } catch {
    return undefined;
  }
}
const getServerSnapshot = () => null;

export function useMemoryIndex() {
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
export function useMemoryStats(cert: string, id: string) {
  const { index, error } = useMemoryIndex();
  return memoryTag(index, cert, id, error);
}
export function useMemoryFilterOptions(bank: QuestionBank, topic?: string) {
  const { index } = useMemoryIndex();
  return memoryFilterOptions(index, bank, topic);
}
