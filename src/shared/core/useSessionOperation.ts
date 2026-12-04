import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react';

import { useSessionActions } from '#/practice/usePractice.ts';
import { useStorageNotice } from '#/ui/StorageNotice.tsx';

import { createSessionOperation } from './session-operation';
import type { SessionStore } from './session-store';

function persistedValue(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return undefined;
  }
}

export function useSessionOperation<T>(store: SessionStore<T>, storageKey: string) {
  const report = useStorageNotice();
  const commit = useSessionActions(store);
  const operation = useMemo(
    () => createSessionOperation(store, commit, () => persistedValue(storageKey), report),
    [store, commit, storageKey, report],
  );
  useLayoutEffect(() => () => operation.cancel(), [operation]);
  const pending = useSyncExternalStore(operation.subscribe, operation.getSnapshot, () => false);

  return { update: operation.update, run: operation.run, pending };
}
