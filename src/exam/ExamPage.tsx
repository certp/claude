import { useStorageNotice } from '../ui/StorageNotice';
import type { Certificate, QuestionBank, ExamSession } from '../catalog/types';
import React from 'react';
import { Topbar } from '../ui/PracticeLayout';
import { useSessionActions } from '../ui/usePractice';
import type { SessionStore } from '../core/session-store';
import { ExamIntro } from './ExamIntro';
import { ExamRun } from './ExamRun';
import { ExamResult } from './ExamResult';
import { startExam, submitExam, retryExam, retakeExam } from './exam-actions.ts';

export function ExamPage({
  cert,
  bank,
  session,
  store,
}: {
  cert: Certificate;
  bank: QuestionBank;
  session: ExamSession;
  store: SessionStore<ExamSession>;
}) {
  const report = useStorageNotice();
  const { update, replace } = useSessionActions(store);
  function transition(action: (state: ExamSession) => ExamSession | null, persist = true) {
    if (update(action, persist)) window.scrollTo(0, 0);
  }
  if (session.phase === 'run')
    return (
      <ExamRun
        cert={cert}
        bank={bank}
        session={session}
        update={update}
        onSubmit={() => transition((state) => submitExam(bank, state, report), false)}
      />
    );
  return (
    <>
      <Topbar cert={cert} count={bank.qs.length} mode="exam" />
      {session.phase === 'intro' ? (
        <ExamIntro
          cert={cert}
          bank={bank}
          session={session}
          replace={replace}
          onStart={() => transition((state) => startExam(bank, state))}
        />
      ) : (
        <ExamResult
          cert={cert}
          bank={bank}
          session={session}
          onRetry={() => transition((state) => retryExam(bank, state, report))}
          onRetake={() => transition((state) => retakeExam(cert.id, state, report))}
        />
      )}
    </>
  );
}
