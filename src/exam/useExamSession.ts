import type { CertId, ExamSession, QuestionBank } from '../catalog/types';
import type { SessionAction, SessionStore } from '../core/session-store';
import { useStorageNotice } from '../ui/StorageNotice';
import { useSessionActions } from '../ui/usePractice';
import { startExam, submitExam, retryExam, retakeExam } from './exam-actions.ts';

export function useExamSession(cert: CertId, bank: QuestionBank, store: SessionStore<ExamSession>) {
  const report = useStorageNotice();
  const { update } = useSessionActions(store);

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
    submit: () => transition((state) => submitExam(bank, state, report), false),
    retry: () => transition((state) => retryExam(bank, state, report)),
    retake: () =>
      transition((state) => (state.phase === 'result' ? retakeExam(cert, state, report) : null)),
  };
}
