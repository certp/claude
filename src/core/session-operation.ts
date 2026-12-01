import type { SessionAction, SessionStore } from './session-store';

type Prepare<T> = (snapshot: T, signal: AbortSignal) => Promise<SessionAction<T>>;

export function createSessionOperation<T>(
  store: Pick<SessionStore<T>, 'getSnapshot'>,
  commit: (action: SessionAction<T>, persist?: boolean) => boolean,
  persistedValue: () => string | null | undefined,
  report: (message: string) => void,
) {
  let operation: AbortController | null = null;
  const listeners = new Set<() => void>();

  function publish() {
    for (const listener of listeners) listener();
  }

  return {
    getSnapshot: () => operation !== null,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    update(action: SessionAction<T>, persist = true) {
      return operation === null && commit(action, persist);
    },
    cancel() {
      if (!operation) return;
      operation.abort();
      operation = null;
      publish();
    },
    async run(prepare: Prepare<T>, failureMessage: string, persist = false) {
      const snapshot = store.getSnapshot();
      if (snapshot === null || operation) return;
      const controller = new AbortController();
      const previous = persistedValue();
      operation = controller;
      publish();
      try {
        const action = await prepare(snapshot, controller.signal);
        if (controller.signal.aborted) return;
        if (store.getSnapshot() !== snapshot || persistedValue() !== previous) {
          report('Tiến độ đã thay đổi. Hãy tải lại trang trước khi thử lại.');
          return;
        }
        commit(action, persist);
      } catch {
        if (!controller.signal.aborted) report(failureMessage);
      } finally {
        if (operation === controller) {
          operation = null;
          publish();
        }
      }
    },
  };
}
