import { produce } from 'immer';

import type { ExamSession, ReadableQuestionBank } from '#/catalog/types.ts';
import type { SessionAction, SessionStore } from '#/core/session-store.ts';
import { KEY } from '#/core/storage.ts';
import { useQuestionLanguage } from '#/core/useLanguagePreference.ts';
import { useSessionOperation } from '#/core/useSessionOperation.ts';
import { useStorageNotice } from '#/ui/StorageNotice.tsx';

import { startExam, submitExam, retryExam, retakeExam } from './exam-actions.ts';

export function useExamSession(bank: ReadableQuestionBank, store: SessionStore<ExamSession>) {
  const report = useStorageNotice();
  const [language] = useQuestionLanguage();
  const { update, run, pending } = useSessionOperation(store, KEY(bank.cert, 'exam'));

  function transition(action: SessionAction<ExamSession>, persist = true) {
    if (update(action, persist)) window.scrollTo(0, 0);
  }

  function setDomains(domains: string[]) {
    update((state) => {
      if (state.phase !== 'intro') return null;
      return produce(state, (draft) => {
        draft.domains = domains;
        Reflect.deleteProperty(draft, 'topic');
      });
    });
  }

  function setSize(size: string) {
    update((state) => (state.phase === 'intro' ? { ...state, size } : null));
  }

  return {
    update,
    pending,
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
