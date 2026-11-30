import { useState } from 'react';

import type { QuestionBank, LearnSession, Question } from '../catalog/types';
import { displayedQuestion } from '../core/question-session.ts';
import type { SessionStore } from '../core/session-store';
import { useLanguagePreference } from '../core/useLanguagePreference';
import { same } from '../core/utils.ts';
import { useMemoryFilterOptions } from '../memory/useMemory';
import { toggleSel } from '../ui/question-card.ts';
import { useStorageNotice } from '../ui/StorageNotice';
import { useSessionActions, useKeyboard, useQuestionNavigation } from '../ui/usePractice';
import {
  learnStats,
  checkAnswer,
  newRound,
  changeOrder,
  resetRound,
  retryWrong,
  exitRetry,
} from './learn-actions.ts';

export function useLearnSession(
  bank: QuestionBank,
  s: LearnSession,
  store: SessionStore<LearnSession>,
) {
  const report = useStorageNotice();
  const { update } = useSessionActions(store);
  const [language, setLanguage] = useLanguagePreference();
  const [reveal, setReveal] = useState(false);
  const [peek, setPeek] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const { mapOpen, setMapOpen, card, scroll } = useQuestionNavigation();
  const questions = bank.byId,
    n = s.order.length;
  const id = s.order[s.idx],
    q: Question | null = id ? displayedQuestion(questions[id], s) : null;
  const selected = s.ans[id] || [],
    checked = !!s.checked[id] || reveal;
  const st = learnStats(bank, s);
  const memoryOptions = useMemoryFilterOptions(bank, s.topic);
  const items = s.order.map((id) => ({
    id,
    m: questions[id].m,
    cls: s.checked[id] ? (same(s.ans[id] || [], questions[id].a) ? 'done' : 'bad') : '',
  }));

  function go(idx: number) {
    if (update((state) => (idx >= 0 && idx < state.order.length ? { ...state, idx } : null))) {
      setPeek(null);
      scroll();
    }
  }

  function select(key: string) {
    update((state) => {
      const active = state.order[state.idx];
      if (!active || state.checked[active] || reveal) return null;
      return {
        ...state,
        ans: { ...state.ans, [active]: toggleSel(questions[active], state.ans[active] || [], key) },
      };
    });
  }

  function check() {
    update((state) => checkAnswer(bank, state, reveal, report), false);
  }

  function reorder(rnd: boolean, patch: Partial<LearnSession> = {}, force = false) {
    update((state) => changeOrder(bank, { ...state, ...patch }, rnd, force));
    setPeek(null);
    setMapOpen(false);
  }

  function changeFilter(value?: string) {
    if (update((state) => newRound(bank, state, value, report))) {
      setReveal(false);
      setPeek(null);
      setMapOpen(false);
    }
  }

  function reset() {
    if (update((state) => resetRound(bank, state, report))) {
      setPeek(null);
      setMapOpen(false);
    }
    setConfirmReset(false);
  }

  function retry() {
    if (update((state) => retryWrong(bank, state))) {
      setPeek(null);
      window.scrollTo(0, 0);
    }
  }

  function exit() {
    update(exitRetry);
    setPeek(null);
  }

  useKeyboard((e) => {
    if (!q) return;
    if (e.key === 'ArrowRight') go(s.idx + 1);
    else if (e.key === 'ArrowLeft') go(s.idx - 1);
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (checked) go(s.idx + 1);
      else check();
    } else if (/^[1-9]$/.test(e.key) && !checked && q.o[+e.key - 1]) select(q.o[+e.key - 1].k);
  }, confirmReset);
  return {
    s,
    q,
    id,
    n,
    selected,
    checked,
    st,
    items,
    language,
    setLanguage,
    reveal,
    setReveal,
    peek,
    setPeek,
    confirmReset,
    setConfirmReset,
    mapOpen,
    setMapOpen,
    card,
    go,
    select,
    check,
    reorder,
    changeFilter,
    reset,
    retry,
    exit,
    memoryOptions,
  };
}
