import { useEffect, useRef, useState, useCallback } from 'react';
import { KEY, LS } from '../core/storage.ts';
import { useStorageNotice } from './StorageNotice';
import type { PracticeMode } from '../catalog/types';

export function useSession<T>(cert: string, mode: PracticeMode, initial: T) {
  const report = useStorageNotice();
  const [session, setSession] = useState(initial);
  const current = useRef(initial);
  const replace = useCallback(
    (next: T, persist = true) => {
      current.current = next;
      if (persist && !LS.set(KEY(cert, mode), next))
        report('Không thể lưu tiến độ. Hãy kiểm tra dung lượng bộ nhớ trước khi thoát trang.');
      setSession(next);
    },
    [cert, mode, report],
  );
  return { session, current, replace };
}
export function useKeyboard(handler: (event: KeyboardEvent) => void, disabled = false) {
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
      handler(e);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [handler, disabled]);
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
