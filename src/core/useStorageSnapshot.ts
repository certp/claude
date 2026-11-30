import { useMemo, useSyncExternalStore } from 'react';

import { STORAGE_CHANGE } from './storage.ts';

export function subscribeStorage(listener: () => void) {
  window.addEventListener('storage', listener);
  window.addEventListener(STORAGE_CHANGE, listener);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener(STORAGE_CHANGE, listener);
  };
}

function rawValues(keys: readonly string[]): string {
  try {
    return JSON.stringify(keys.map((key) => localStorage.getItem(key)));
  } catch {
    return '[]';
  }
}

const serverSnapshot = () => '[]';

export function useStorageSnapshot<T>(keys: readonly string[]) {
  const raw = useSyncExternalStore(subscribeStorage, () => rawValues(keys), serverSnapshot);

  return useMemo(() => {
    const values: (string | null)[] = JSON.parse(raw);

    return keys.map((_, i) => {
      try {
        return values[i] ? (JSON.parse(values[i]) as T) : null;
      } catch {
        return null;
      }
    });
  }, [raw, keys]);
}
