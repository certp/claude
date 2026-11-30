import { useEffect, useEffectEvent, useRef, useState, useCallback } from 'react';

import type { ExamSession, LearnSession, QuestionBank } from '../catalog/types';
import type { SessionAction, SessionStore } from '../core/session-store';
import { toggleSel } from './question-card.ts';
import { useStorageNotice } from './StorageNotice';

export function useSessionActions<T>(store: SessionStore<T>) {
  const report = useStorageNotice();

  return useCallback(
    (action: SessionAction<T>, persist = true) =>
      store.update(action, persist, () =>
        report('Không thể lưu tiến độ. Hãy kiểm tra dung lượng bộ nhớ trước khi thoát trang.'),
      ),
    [store, report],
  );
}

export function useKeyboard(handler: (event: KeyboardEvent) => void, disabled = false) {
  const onKey = useEffectEvent(handler);
  useEffect(() => {
    if (disabled) return;

    const key = (e: KeyboardEvent) => {
      if (
        document.querySelector('dialog[data-select-popup][open]') ||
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

export function useQuestionNavigation<T extends LearnSession | ExamSession>(
  bank: QuestionBank,
  update: (action: SessionAction<T>) => boolean,
  reveal = false,
  onNavigate?: () => void,
) {
  const [mapOpen, setMapOpen] = useState(false);
  const card = useRef<HTMLElement>(null);

  function go(idx: number) {
    if (
      !update((state) => {
        if ('phase' in state && state.phase !== 'run') return null;
        const ids = 'order' in state ? state.order : state.ids;

        return idx >= 0 && idx < ids.length ? { ...state, idx } : null;
      })
    )
      return;
    onNavigate?.();
    setMapOpen(false);
    if (
      window.matchMedia('(min-width:1200px)').matches &&
      card.current?.hasAttribute('data-question-scroll')
    )
      card.current.scrollTo({ top: 0 });
    else if (window.matchMedia('(max-width:760px)').matches)
      card.current?.scrollIntoView({ block: 'start' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function select(key: string) {
    update((state) => {
      if ('phase' in state && state.phase !== 'run') return null;
      const ids = 'order' in state ? state.order : state.ids;
      const id = ids[state.idx];
      if (!id || reveal || ('checked' in state && state.checked[id])) return null;
      return {
        ...state,
        ans: { ...state.ans, [id]: toggleSel(bank.byId[id], state.ans[id] || [], key) },
      };
    });
  }

  return { mapOpen, setMapOpen, card, go, select };
}
