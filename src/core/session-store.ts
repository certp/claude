export type SessionAction<T> = (state: T) => T | null;

export function createSessionStore<T>(load: () => T, persist: (state: T) => boolean) {
  let snapshot: T | null = null;
  const listeners = new Set<() => void>();

  function publish(next: T) {
    if (Object.is(snapshot, next)) return;
    snapshot = next;
    for (const listener of listeners) listener();
  }

  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => null,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    initialize() {
      if (snapshot === null) publish(load());
    },
    update(action: SessionAction<T>, save = true, onStorageError?: () => void) {
      if (snapshot === null) return false;
      const next = action(snapshot);
      if (next === null) return false;
      if (save && !persist(next)) onStorageError?.();
      publish(next);
      return true;
    },
  };
}

export type SessionStore<T> = ReturnType<typeof createSessionStore<T>>;
