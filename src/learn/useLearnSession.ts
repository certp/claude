import { useEffect, useMemo, useState } from 'react';

import { requireGrade } from '../catalog/question-reader';
import type { ReadableQuestionBank, LearnSession, DisplayLanguage } from '../catalog/types';
import { useQuestionGrades, useQuestionReader } from '../catalog/useQuestionReader';
import { displayedQuestion } from '../core/question-session.ts';
import type { SessionStore } from '../core/session-store';
import { KEY } from '../core/storage';
import {
  useExplanationLanguage,
  useQuestionLanguage,
  useUiLanguage,
} from '../core/useLanguagePreference';
import { useSessionOperation } from '../core/useSessionOperation';
import { useMemoryFilterOptions, useMemoryNow } from '../memory/useMemory';
import { useStorageNotice } from '../ui/StorageNotice';
import { useKeyboard, useQuestionNavigation } from '../ui/usePractice';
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
  bank: ReadableQuestionBank,
  s: LearnSession,
  store: SessionStore<LearnSession>,
) {
  const report = useStorageNotice();
  const { update, run, pending } = useSessionOperation(store, KEY(bank.cert, 'learn'));
  const [language, setPreferredLanguage] = useQuestionLanguage();
  const [uiLanguage] = useUiLanguage();
  const [useUiQuestionLanguage, setUseUiQuestionLanguage] = useState(false);
  const questionLanguage = useUiQuestionLanguage ? uiLanguage : language;
  const [explanationLanguage] = useExplanationLanguage();
  const [reveal, setReveal] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const { mapOpen, setMapOpen, card, go, select } = useQuestionNavigation(bank, update, reveal);
  const questions = bank.byId,
    n = s.order.length;
  const id = s.order[s.idx];
  const selected = s.ans[id] || [],
    checked = !!s.checked[id] || reveal;
  const {
    question: rawQuestion,
    error: questionError,
    solutionLoading,
    retry: retryQuestion,
  } = useQuestionReader(bank, id, checked, questionLanguage, explanationLanguage);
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
    cls: s.checked[id] && grades ? (requireGrade(grades, id) ? 'done' : 'bad') : '',
  }));

  const st = { ok: 0, ko: 0, left: n };
  for (const item of items) {
    if (item.cls === 'done') st.ok++;
    else if (item.cls === 'bad') st.ko++;
    else continue;
    st.left--;
  }

  function check() {
    if (!q || checked || selected.length !== q.m) return;
    void run(async (snapshot, signal) => {
      const activeId = snapshot.order[snapshot.idx];
      const result = await bank.reader.grade({ [activeId]: snapshot.ans[activeId] || [] }, signal);

      return (state) => checkAnswer(bank, state, requireGrade(result, activeId), reveal, report);
    }, 'learn.checkError');
  }

  function reorder(rnd: boolean, patch: Partial<LearnSession> = {}, force = false) {
    update((state) => changeOrder(bank, { ...state, ...patch }, rnd, force));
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
      setMapOpen(false);
    }
  }

  function setExamDeadline(examDeadline?: number) {
    update((state) => changeExamDeadline(state, examDeadline));
  }

  function changeFilter(value: string) {
    if (update((state) => newRound(bank, state, value, report))) {
      setReveal(false);
      setMapOpen(false);
    }
  }

  function reset() {
    if (update((state) => resetRound(bank, state, report))) {
      setReveal(false);
      setMapOpen(false);
    }
    setConfirmReset(false);
  }

  function retry() {
    if (grades && update((state) => retryWrong(state, grades))) {
      window.scrollTo(0, 0);
    }
  }

  function exit() {
    update(exitRetry);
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
  }, confirmReset || pending);
  return {
    s,
    q,
    questionError,
    solutionLoading,
    retryQuestion,
    id,
    n,
    selected,
    checked,
    pending,
    gradesPending: grades === null,
    st,
    items,
    language,
    setLanguage: (next: DisplayLanguage) => {
      setPreferredLanguage(next);
      setUseUiQuestionLanguage(false);
    },
    targetQuestionLanguage: useUiQuestionLanguage ? language : uiLanguage,
    canSwitchQuestionLanguage: language !== uiLanguage,
    switchQuestionLanguage: () => setUseUiQuestionLanguage((value) => !value),
    reveal,
    setReveal,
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
