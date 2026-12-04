import { useState } from 'react';

import type { ExamRunSession, ReadableQuestionBank } from '#/catalog/types.ts';
import { useQuestionReader } from '#/catalog/useQuestionReader.ts';
import { displayedQuestion } from '#/core/question-session.ts';
import { useQuestionLanguage } from '#/core/useLanguagePreference.ts';
import { useCompactWorkspace } from '#/practice/PracticeLayout.tsx';
import type { QuestionActions } from '#/practice/question-actions.ts';
import { useKeyboard, useQuestionNavigation } from '#/practice/usePractice.ts';

import { examProgress, exSel } from './exam-session.ts';

export type ExamRunActions = QuestionActions & {
  clearAnswer: (id: string) => void;
  toggleFlag: (id: string) => void;
};

export function useExamRun(
  bank: ReadableQuestionBank,
  s: ExamRunSession,
  actions: ExamRunActions,
  pending: boolean,
) {
  const [preferredLanguage] = useQuestionLanguage();
  const language = s.language ?? preferredLanguage;
  const [confirm, setConfirm] = useState(false);
  const mobile = useCompactWorkspace();
  const { mapOpen, setMapOpen, card, go, select } = useQuestionNavigation(actions);
  const id = s.ids[s.idx],
    n = s.ids.length;
  const { question: rawQuestion, error, retry } = useQuestionReader(bank, id, false, language);
  const q = rawQuestion ? displayedQuestion(rawQuestion, s) : null;
  const selected = exSel(s, id);
  const flagged = s.flagged ?? [];
  const marked = flagged.includes(id);
  const { items, answered, partial, left } = examProgress(bank, s);
  const nextUnanswered = items.findIndex((item, index) => index !== s.idx && item.cls !== 'done');
  const nextFlagged = items.findIndex((item, index) => index !== s.idx && item.flagged);

  function toggleFlag() {
    actions.toggleFlag(id);
  }

  function clearAnswer() {
    actions.clearAnswer(id);
  }

  useKeyboard(
    (e) => {
      if (e.key === 'ArrowRight') go(s.idx + 1);
      else if (e.key === 'ArrowLeft') go(s.idx - 1);
      else if (/^[1-9]$/.test(e.key) && q?.o[+e.key - 1]) select(q.o[+e.key - 1].k);
    },
    pending || confirm || (mobile && mapOpen),
  );

  return {
    confirm,
    setConfirm,
    mobile,
    mapOpen,
    setMapOpen,
    card,
    go,
    select,
    id,
    n,
    q,
    error,
    retry,
    selected,
    flagged,
    marked,
    items,
    answered,
    partial,
    left,
    nextUnanswered,
    nextFlagged,
    toggleFlag,
    clearAnswer,
  };
}
