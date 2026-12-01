import type { ExamSession, QuestionBank } from '../catalog/types';
import type { SessionAction, SessionStore } from '../core/session-store';
import { useStorageNotice } from '../ui/StorageNotice';
import { useSessionActions } from '../ui/usePractice';
import { startExam, submitExam, retryExam, retakeExam } from './exam-actions.ts';

export function useExamSession(bank: QuestionBank, store: SessionStore<ExamSession>) {
  const report = useStorageNotice();
  const update = useSessionActions(store);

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
    setDomains,
    setSize,
    start: () => transition((state) => (state.phase === 'intro' ? startExam(bank, state) : null)),
    submit: () => {
      if (!bank.reader) {
        transition((state) => submitExam(bank, state, report), false);
        return;
      }
      const snapshot = store.getSnapshot();
      if (!snapshot || snapshot.phase !== 'run') return;
      const answers = Object.fromEntries(snapshot.ids.map((id) => [id, snapshot.ans[id] || []]));
      void bank.reader.grade(answers).then(
        (grades) =>
          transition(
            (state) => (state === snapshot ? submitExam(bank, state, report, grades) : null),
            false,
          ),
        () => report('Không thể chấm điểm. Hãy thử nộp bài lại.'),
      );
    },
    retry: () => transition((state) => retryExam(bank, state, report)),
    retake: () =>
      transition((state) =>
        state.phase === 'result' ? retakeExam(bank.cert, state, report) : null,
      ),
  };
}
