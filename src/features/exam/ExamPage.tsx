import React from 'react';

import type { Certificate, ReadableQuestionBank, ExamSession } from '#/catalog/types.ts';
import type { SessionStore } from '#/core/session-store.ts';
import { Topbar } from '#/practice/PracticeLayout.tsx';

import { ExamIntro } from './ExamIntro';
import { ExamResult } from './ExamResult';
import { ExamRun } from './ExamRun';
import { useExamSession } from './useExamSession';

export function ExamPage({
  cert,
  bank,
  session,
  store,
}: {
  cert: Certificate;
  bank: ReadableQuestionBank;
  session: ExamSession;
  store: SessionStore<ExamSession>;
}) {
  const actions = useExamSession(bank, store);
  if (session.phase === 'run')
    return (
      <ExamRun
        cert={cert}
        bank={bank}
        session={session}
        actions={actions.questions}
        onSubmit={actions.submit}
        pending={actions.pending}
      />
    );
  return (
    <>
      <Topbar
        cert={cert}
        count={bank.qs.length}
        mode="exam"
      />
      {session.phase === 'intro' ? (
        <ExamIntro
          cert={cert}
          bank={bank}
          session={session}
          onDomainsChange={actions.setDomains}
          onSizeChange={actions.setSize}
          onStart={actions.start}
          pending={actions.pending}
        />
      ) : (
        <ExamResult
          cert={cert}
          bank={bank}
          session={session}
          onRetry={actions.retry}
          pending={actions.pending}
          onRetake={actions.retake}
        />
      )}
    </>
  );
}
