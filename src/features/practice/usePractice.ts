import { produce } from 'immer';
import { useEffect, useEffectEvent, useRef, useState, useCallback } from 'react';

import { toggleSel } from '#/catalog/question-format.ts';
import type { ExamSession, LearnSession, QuestionBank } from '#/catalog/types.ts';
import type { SessionAction, SessionStore } from '#/core/session-store.ts';
import { compactWorkspaceQuery } from '#/ui/breakpoints.ts';
import { useStorageNotice } from '#/ui/StorageNotice.tsx';

import { canSelectReadingAnswer, changeReadingView } from './question/reading-transition';

export function useSessionActions<T>(store: SessionStore<T>) {
  const report = useStorageNotice();

  return useCallback(
    (action: SessionAction<T>, persist = true) =>
      store.update(action, persist, () => report('storage.progressFailed')),
    [store, report],
  );
}

export function useKeyboard(handler: (event: KeyboardEvent) => void, disabled = false) {
  const onKey = useEffectEvent(handler);
  useEffect(() => {
    if (disabled) return;

    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target instanceof Element &&
          e.target.closest(
            'input,select,textarea,button,a,[role="button"],[data-selection-overlay],[contenteditable],[role="dialog"],[role="alertdialog"],[role="listbox"],[role="option"]',
          ))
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
    changeReadingView(() => {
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
      if (window.matchMedia(compactWorkspaceQuery).matches)
        card.current?.scrollIntoView({ block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }

  function select(key: string) {
    if (!canSelectReadingAnswer()) return;
    update((state) => {
      if ('phase' in state && state.phase !== 'run') return null;
      const ids = 'order' in state ? state.order : state.ids;
      const id = ids[state.idx];
      if (!id || reveal || ('checked' in state && state.checked[id])) return null;
      return produce(state, (draft: LearnSession | ExamSession) => {
        if ('ans' in draft) draft.ans[id] = toggleSel(bank.byId[id], draft.ans[id] || [], key);
      });
    });
  }

  return { mapOpen, setMapOpen, card, go, select };
}
