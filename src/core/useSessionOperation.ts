import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { useStorageNotice } from '../ui/StorageNotice';
import { useSessionActions } from '../ui/usePractice';
import type { SessionAction, SessionStore } from './session-store';

type Prepare<T> = (snapshot: T, signal: AbortSignal) => Promise<SessionAction<T>>;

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
  const operation = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  useLayoutEffect(() => {
    return () => {
      operation.current?.abort();
      operation.current = null;
    };
  }, [store, storageKey]);

  const update = useCallback(
    (action: SessionAction<T>, persist = true) =>
      operation.current === null && commit(action, persist),
    [commit],
  );

  async function run(prepare: Prepare<T>, failureMessage: string) {
    const snapshot = store.getSnapshot();
    if (snapshot === null || operation.current) return;
    const controller = new AbortController();
    const previous = persistedValue(storageKey);
    operation.current = controller;
    setPending(true);
    try {
      const action = await prepare(snapshot, controller.signal);
      if (controller.signal.aborted) return;
      if (store.getSnapshot() !== snapshot || persistedValue(storageKey) !== previous) {
        report('Tiến độ đã thay đổi. Hãy tải lại trang trước khi thử lại.');
        return;
      }
      commit(action, false);
    } catch {
      if (!controller.signal.aborted) report(failureMessage);
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        setPending(false);
      }
    }
  }

  return { update, run, pending };
}
