import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';

import type { QuestionBank } from '../catalog/types';
import { useUiTranslation } from '../core/i18n';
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
  const { t } = useUiTranslation();
  const { index, error, now } = useMemoryIndex();

  const stats = index.get(cert + ':' + id) || blankMemoryStats();
  const status = memoryStatus(stats, now);
  const review = memoryDueLabel(stats, now);

  return {
    error,
    status,
    label: t(MEMORY_LABELS[status === 'wrong' || status === 'forgotten' ? 'weak' : status]),
    right: stats.right,
    wrong: stats.wrong,
    reviewLabel: review ? t(review.key, { count: review.count }) : null,
    readiness: examReadiness(stats, now, deadline),
  };
}

export function useMemoryFilterOptions(
  bank: QuestionBank,
  topic?: string | readonly string[],
  deadline?: number,
) {
  const { index, now } = useMemoryIndex();
  const { t } = useUiTranslation();

  return useMemo(
    () =>
      memoryFilterOptions(index, bank, now, topic, deadline).map((option) => ({
        ...option,
        label: t(option.label),
      })),
    [index, bank, now, topic, deadline, t],
  );
}

export function useMemoryOverview(bank: QuestionBank, deadline?: number) {
  const { index, now, error } = useMemoryIndex();
  const { i18n, t } = useUiTranslation();
  const language = i18n.language === 'en' ? 'en' : 'vi';
  const overview = useMemo(
    () => memoryOverview(index, bank, now, deadline, language),
    [index, bank, now, deadline, language],
  );
  return {
    overview: {
      ...overview,
      domains: overview.domains.map((domain) => ({
        ...domain,
        label: domain.label === 'memory.unclassified' ? t(domain.label) : domain.label,
      })),
    },
    error,
  };
}
