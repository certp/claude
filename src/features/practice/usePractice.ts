import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { compactWorkspaceQuery } from '#/ui/breakpoints.ts';

import type { QuestionActions } from './question-actions.ts';
import { canSelectReadingAnswer, changeReadingView } from './question/reading-transition';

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

export function useQuestionNavigation(actions: QuestionActions, onNavigate?: () => void) {
  const [mapOpen, setMapOpen] = useState(false);
  const card = useRef<HTMLElement>(null);

  function go(idx: number) {
    changeReadingView(() => {
      if (!actions.navigate(idx)) return;
      onNavigate?.();
      setMapOpen(false);
      if (window.matchMedia(compactWorkspaceQuery).matches)
        card.current?.scrollIntoView({ block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }

  function select(key: string) {
    if (canSelectReadingAnswer()) actions.selectAnswer(key);
  }

  return { mapOpen, setMapOpen, card, go, select };
}
