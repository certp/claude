import type { JournaledState, MemoryEvent } from './types';

export type ReportStorageError = (message: string) => void;

import { notifyStorageChange } from '../core/storage.ts';
import { flushMemoryState, commitMemoryState } from './history.ts';

function recoverMemorySession<T extends JournaledState | null>(key: string, state: T): T {
  try {
    return flushMemoryState(key, state);
  } catch {
    return state;
  } finally {
    notifyStorageChange();
  }
}

function ensureMemorySession<T extends JournaledState>(
  key: string,
  state: T,
  report: ReportStorageError = console.warn,
): T | null {
  try {
    return flushMemoryState(key, state);
  } catch {
    report(
      'storage.statsFailed',
    );
    return null;
  } finally {
    notifyStorageChange();
  }
}

function saveMemoryTransition<T extends object>(
  key: string,
  next: T,
  events: MemoryEvent[],
  report: ReportStorageError = console.warn,
): T | null {
  try {
    const result = commitMemoryState(key, next, events);
    if (result.pending)
      report(
        'storage.statsPending',
      );
    return result.state;
  } catch {
    report('storage.resultFailed');
    return null;
  } finally {
    notifyStorageChange();
  }
}

export { recoverMemorySession, ensureMemorySession, saveMemoryTransition };
