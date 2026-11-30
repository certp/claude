// Browser persistence is an external store; notify same-document subscribers
// only after a successful write. The standard storage event covers other tabs.
export const STORAGE_CHANGE = 'ccprac:storage-change';
export function notifyStorageChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(STORAGE_CHANGE));
}
const LS = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      notifyStorageChange();
      return true;
    } catch {
      return false;
    }
  },
};
const KEY = (c, m) => `ccprac.v1.${c}.${m}`;
export { LS, KEY };
