import { useEffect, useMemo, useState } from 'react';

import { hasSolution, requireGrade } from '#/catalog/question-reader.ts';
import type { ReadableQuestionBank, LearnSession } from '#/catalog/types.ts';
import { useQuestionGrades, useQuestionReader } from '#/catalog/useQuestionReader.ts';
import { displayedQuestion } from '#/core/question-session.ts';
import type { SessionStore } from '#/core/session-store.ts';
import { KEY } from '#/core/storage.ts';
import { useExplanationLanguage, useStudyQuestionLanguage } from '#/core/useLanguagePreference.ts';
import { useSessionOperation } from '#/core/useSessionOperation.ts';
import { useMemoryFilterOptions, useMemoryNow } from '#/memory/useMemory.ts';
import { createQuestionActions } from '#/practice/question-actions.ts';
import { changeReadingView } from '#/practice/question/reading-transition.ts';
import { useKeyboard, useQuestionNavigation } from '#/practice/usePractice.ts';
import { useStorageNotice } from '#/ui/StorageNotice.tsx';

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
import { applyLearningFilters, retryCurrentQuestion } from './learning-round.ts';

export function useLearnSession(
  bank: ReadableQuestionBank,
  s: LearnSession,
  store: SessionStore<LearnSession>,
) {
  const report = useStorageNotice();
  const { update, run, pending } = useSessionOperation(store, KEY(bank.cert, 'learn'));
  const [language, setLanguage] = useStudyQuestionLanguage();
  const [explanationLanguage] = useExplanationLanguage();
  const [reveal, setReveal] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const navigation = useQuestionNavigation(createQuestionActions(bank, update, reveal));
  const { mapOpen, setMapOpen, card, go, select } = navigation;
  const questions = bank.byId,
    n = s.order.length;
  const id = s.order[s.idx];
  const selected = s.ans[id] || [],
    checked = !!s.checked[id] || reveal;
  const {
    question: rawQuestion,
    error: questionError,
    solutionLoading,
    questionLoading,
    translationError,
    retry: retryQuestion,
  } = useQuestionReader(bank, id, checked, language, explanationLanguage);
  const q = rawQuestion ? displayedQuestion(rawQuestion, s) : null;
  const grades = useQuestionGrades(
    bank,
    Object.fromEntries(s.order.filter((id) => s.checked[id]).map((id) => [id, s.ans[id] || []])),
  );
  const canRetryCurrent = !!s.checked[id] && grades?.[id] === false;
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

  function reorder(rnd: boolean, force = false) {
    update((state) => changeOrder(bank, state, rnd, force));
    setMapOpen(false);
  }

  function applyFilters(domains: string[], memoryFilters: string[]) {
    if (update((state) => applyLearningFilters(bank, state, domains, memoryFilters))) {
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

  function retryCurrent() {
    if (!canRetryCurrent) return;
    changeReadingView(() => {
      if (update((state) => (state === s ? retryCurrentQuestion(state, id, false) : null))) {
        setReveal(false);
        card.current?.scrollIntoView({ block: 'start' });
      }
    });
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
      if (checked) {
        if (hasSolution(q)) go(s.idx + 1);
      } else check();
    } else if (/^[1-9]$/.test(e.key) && !checked && q.o[+e.key - 1]) select(q.o[+e.key - 1].k);
  }, confirmReset || pending);
  return {
    s,
    q,
    questionError,
    solutionLoading,
    questionLoading,
    translationError,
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
    setLanguage,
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
    canRetryCurrent,
    retryCurrent,
    exit,
  };
}
