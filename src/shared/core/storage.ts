// Browser persistence is an external store; notify same-document subscribers
// only after a successful write. The standard storage event covers other tabs.
export const STORAGE_CHANGE = 'ccprac:storage-change';

export function notifyStorageChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(STORAGE_CHANGE));
}

const LS = {
  get<T = unknown>(k: string): T | null {
    try {
      const raw = localStorage.getItem(k);

      return raw === null ? null : (JSON.parse(raw) as T);
    } catch {
      return null;
    }
  },
  set(k: string, v: unknown): boolean {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      notifyStorageChange();
      return true;
    } catch {
      return false;
    }
  },
};

const KEY = (c: string, m: string) => `ccprac.v1.${c}.${m}`;

export { LS, KEY };
