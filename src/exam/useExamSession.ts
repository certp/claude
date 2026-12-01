import type { ExamSession, ReadableQuestionBank } from '../catalog/types';
import type { SessionAction, SessionStore } from '../core/session-store';
import { useStorageNotice } from '../ui/StorageNotice';
import { KEY } from '../core/storage';
import { useSessionOperation } from '../core/useSessionOperation';
import { startExam, submitExam, retryExam, retakeExam } from './exam-actions.ts';

export function useExamSession(bank: ReadableQuestionBank, store: SessionStore<ExamSession>) {
  const report = useStorageNotice();
  const { update, run, pending } = useSessionOperation(store, KEY(bank.cert, 'exam'));

  function transition(action: SessionAction<ExamSession>, persist = true) {
    if (update(action, persist)) window.scrollTo(0, 0);
  }

  function setDomains(domains: string[]) {
    update((state) => {
      if (state.phase !== 'intro') return null;
      const next = { ...state, domains };
      delete next.topic;
      return next;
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
    start: () => transition((state) => (state.phase === 'intro' ? startExam(bank, state) : null)),
    submit: () => {
      void run(async (snapshot, signal) => {
        if (snapshot.phase !== 'run') return () => null;
        const answers = Object.fromEntries(snapshot.ids.map((id) => [id, snapshot.ans[id] || []]));
        const grades = await bank.reader.grade(answers, signal);

        return (state) => submitExam(bank, state, grades, report);
      }, 'Không thể chấm điểm. Hãy thử nộp bài lại.');
    },
    retry: () => transition((state) => retryExam(bank, state, report)),
    retake: () =>
      transition((state) =>
        state.phase === 'result' ? retakeExam(bank.cert, state, report) : null,
      ),
  };
}
