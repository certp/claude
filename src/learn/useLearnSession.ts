import { useEffect, useMemo, useState } from 'react';

import type { QuestionBank, LearnSession } from '../catalog/types';
import { useQuestionGrades, useQuestionReader } from '../catalog/useQuestionReader';
import { displayedQuestion } from '../core/question-session.ts';
import type { SessionStore } from '../core/session-store';
import { useLanguagePreference } from '../core/useLanguagePreference';
import { useMemoryFilterOptions, useMemoryNow } from '../memory/useMemory';
import { useStorageNotice } from '../ui/StorageNotice';
import { useSessionActions, useKeyboard, useQuestionNavigation } from '../ui/usePractice';
import {
  changeExamDeadline,
  checkAnswer,
  changeOrder,
  newRound,
  resetRound,
  retryWrong,
  exitRetry,
} from './learn-actions.ts';
import { selectedDomains } from './learn-session';

export function useLearnSession(
  bank: QuestionBank,
  s: LearnSession,
  store: SessionStore<LearnSession>,
) {
  const report = useStorageNotice();
  const update = useSessionActions(store);
  const [language, setLanguage] = useLanguagePreference();
  const [reveal, setReveal] = useState(false);
  const [peek, setPeek] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const { mapOpen, setMapOpen, card, go, select } = useQuestionNavigation(
    bank,
    update,
    reveal,
    () => setPeek(null),
  );
  const questions = bank.byId,
    n = s.order.length;
  const id = s.order[s.idx];
  const selected = s.ans[id] || [],
    checked = !!s.checked[id] || reveal;
  const rawQuestion = useQuestionReader(bank, id, checked);
  const q = rawQuestion ? displayedQuestion(rawQuestion, s) : null;
  const grades = useQuestionGrades(
    bank,
    Object.fromEntries(s.order.filter((id) => s.checked[id]).map((id) => [id, s.ans[id] || []])),
  );
  const now = useMemoryNow();
  const domains = useMemo(
    () => selectedDomains(bank, { domains: s.domains, topic: s.topic }),
    [bank, s.domains, s.topic],
  );
  const memoryOptions = useMemoryFilterOptions(bank, domains, s.examDeadline);
  const hasExamRisk = (s.memoryFilters ?? [s.memoryFilter]).includes('exam-risk');
  useEffect(() => {
    if (!hasExamRisk || (s.examDeadline && s.examDeadline > now)) return;
    update((state) => changeExamDeadline(state, state.examDeadline, now));
  }, [hasExamRisk, s.examDeadline, now, update]);
  const items = s.order.map((id) => ({
    id,
    m: questions[id].m,
    cls: s.checked[id] && grades ? (grades[id] ? 'done' : 'bad') : '',
  }));

  const st = { ok: 0, ko: 0, left: n };
  for (const item of items) {
    if (item.cls === 'done') st.ok++;
    else if (item.cls === 'bad') st.ko++;
    else continue;
    st.left--;
  }

  function check() {
    if (!bank.reader) {
      update((state) => checkAnswer(bank, state, reveal, report), false);
      return;
    }
    const snapshot = store.getSnapshot();
    if (!q || !snapshot || checked || selected.length !== q.m) return;
    void bank.reader.grade({ [id]: selected }).then(
      (result) => {
        update(
          (state) =>
            state === snapshot ? checkAnswer(bank, state, reveal, report, result[id]) : null,
          false,
        );
      },
      () => report('Không thể kiểm tra đáp án. Hãy thử lại.'),
    );
  }

  function reorder(rnd: boolean, patch: Partial<LearnSession> = {}, force = false) {
    update((state) => changeOrder(bank, { ...state, ...patch }, rnd, force));
    setPeek(null);
    setMapOpen(false);
  }

  function applyFilters(domains: string[], memoryFilters: string[]) {
    if (
      update((state) => {
        const next = { ...state, domains, memoryFilters };
        delete next.topic;
        delete next.memoryFilter;
        return changeOrder(bank, next, state.shuffle, true);
      })
    ) {
      setReveal(false);
      setPeek(null);
      setMapOpen(false);
    }
  }

  function setExamDeadline(examDeadline?: number) {
    update((state) => changeExamDeadline(state, examDeadline));
  }

  function changeFilter(value: string) {
    if (update((state) => newRound(bank, state, value, report))) {
      setReveal(false);
      setPeek(null);
      setMapOpen(false);
    }
  }

  function reset() {
    if (update((state) => resetRound(bank, state, report))) {
      setReveal(false);
      setPeek(null);
      setMapOpen(false);
    }
    setConfirmReset(false);
  }

  function retry() {
    if (grades && update((state) => retryWrong(bank, state, grades))) {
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
    applyFilters,
    changeFilter,
    setExamDeadline,
    memoryOptions,
    reset,
    retry,
    exit,
  };
}
