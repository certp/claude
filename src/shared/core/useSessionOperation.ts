import { useCallback, useLayoutEffect, useMemo, useSyncExternalStore } from 'react';

import { useStorageNotice } from '#/ui/StorageNotice.tsx';

import { createSessionOperation } from './session-operation';
import type { SessionAction, SessionStore } from './session-store';

function persistedValue(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return undefined;
  }
}

export function useSessionOperation<T>(store: SessionStore<T>, storageKey: string) {
  const report = useStorageNotice();
  const commit = useCallback(
    (action: SessionAction<T>, persist = true) =>
      store.update(action, persist, () => report('storage.progressFailed')),
    [store, report],
  );
  const operation = useMemo(
    () => createSessionOperation(store, commit, () => persistedValue(storageKey), report),
    [store, commit, storageKey, report],
  );
  useLayoutEffect(() => () => operation.cancel(), [operation]);
  const pending = useSyncExternalStore(operation.subscribe, operation.getSnapshot, () => false);

  return { update: operation.update, run: operation.run, pending };
}
