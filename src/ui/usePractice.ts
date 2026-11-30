import { useEffect, useEffectEvent, useRef, useState, useCallback } from 'react';
import type { SessionAction, SessionStore } from '../core/session-store';
import { useStorageNotice } from './StorageNotice';

export function useSessionActions<T>(store: SessionStore<T>) {
  const report = useStorageNotice();
  const update = useCallback(
    (action: SessionAction<T>, persist = true) =>
      store.update(action, persist, () =>
        report('Không thể lưu tiến độ. Hãy kiểm tra dung lượng bộ nhớ trước khi thoát trang.'),
      ),
    [store, report],
  );
  const replace = useCallback((next: T) => update(() => next), [update]);
  return { update, replace };
}
export function useKeyboard(handler: (event: KeyboardEvent) => void, disabled = false) {
  const onKey = useEffectEvent(handler);
  useEffect(() => {
    if (disabled) return;
    const key = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target instanceof Element &&
          e.target.closest('input,select,textarea,button,a,[contenteditable]'))
      )
        return;
      onKey(e);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [disabled]);
}
export function useQuestionNavigation() {
  const [mapOpen, setMapOpen] = useState(false);
  const card = useRef<HTMLElement>(null);
  const scroll = useCallback(() => {
    setMapOpen(false);
    if (window.matchMedia('(max-width:760px)').matches)
      card.current?.scrollIntoView({ block: 'start' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  return { mapOpen, setMapOpen, card, scroll };
}
