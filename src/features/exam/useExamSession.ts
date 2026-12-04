import type { ExamSession, ReadableQuestionBank } from '#/catalog/types.ts';
import type { SessionAction, SessionStore } from '#/core/session-store.ts';
import { KEY } from '#/core/storage.ts';
import { useQuestionLanguage } from '#/core/useLanguagePreference.ts';
import { useSessionOperation } from '#/core/useSessionOperation.ts';
import { createQuestionActions } from '#/practice/question-actions.ts';
import { useStorageNotice } from '#/ui/StorageNotice.tsx';

import { startExam, submitExam, retryExam, retakeExam } from './exam-actions.ts';
import {
  changeExamDomains,
  changeExamSize,
  clearExamAnswer,
  toggleExamFlag,
} from './exam-session-model.ts';

export function useExamSession(bank: ReadableQuestionBank, store: SessionStore<ExamSession>) {
  const report = useStorageNotice();
  const [language] = useQuestionLanguage();
  const { update, run, pending } = useSessionOperation(store, KEY(bank.cert, 'exam'));

  function transition(action: SessionAction<ExamSession>, persist = true) {
    if (update(action, persist)) window.scrollTo(0, 0);
  }

  function setDomains(domains: string[]) {
    update((state) => changeExamDomains(state, domains));
  }

  function setSize(size: string) {
    update((state) => changeExamSize(state, size));
  }

  return {
    pending,
    questions: {
      ...createQuestionActions(bank, update),
      clearAnswer: (id: string) => {
        update((state) => clearExamAnswer(state, id));
      },
      toggleFlag: (id: string) => {
        update((state) => toggleExamFlag(state, id));
      },
    },
    setDomains,
    setSize,
    start: () => {
      void run(
        async (_, signal) => {
          await bank.reader.prepare?.(language, signal);

          return (state) => (state.phase === 'intro' ? startExam(bank, state, language) : null);
        },
        'exam.loadError',
        true,
      );
    },
    submit: () => {
      const end = Date.now();
      void run(async (snapshot, signal) => {
        if (snapshot.phase !== 'run') return () => null;
        const answers = Object.fromEntries(snapshot.ids.map((id) => [id, snapshot.ans[id] || []]));
        const grades = await bank.reader.grade(answers, signal);

        return (state) => submitExam(bank, state, grades, report, end);
      }, 'exam.gradeError');
    },
    retry: () => {
      void run(
        async (_, signal) => {
          await bank.reader.prepare?.(language, signal);

          return (state) => retryExam(bank, state, report, language);
        },
        'exam.loadError',
        true,
      );
    },
    retake: () =>
      transition((state) =>
        state.phase === 'result' ? retakeExam(bank.cert, state, report) : null,
      ),
  };
}
