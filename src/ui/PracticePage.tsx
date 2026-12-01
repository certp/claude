import { Link } from '@tanstack/react-router';
import {
  useEffect,
  useMemo,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react';

import type {
  PracticeMode,
  ReadableQuestionBank,
  Certificate,
  LearnSession,
  ExamSession,
} from '../catalog/types';
import { createPracticeSession } from '../core/practice-session';
import type { SessionStore } from '../core/session-store';
import { ExamPage } from '../exam/ExamPage';
import { LearnPage } from '../learn/LearnPage';
import { MemoryProvider } from '../memory/MemoryProvider';
import { buttonClass } from './classes';
import { Button } from './components/button';
import { StorageNoticeProvider } from './StorageNotice';

export function PracticeStatus({ error, retry }: { error?: string; retry?: () => void }) {
  const failed = error !== undefined;

  return (
    <main
      className="home mx-auto max-w-[1100px] px-5 pt-[clamp(32px,7vw,88px)] pb-14 max-[760px]:px-3.5 max-[760px]:py-6"
      role={failed ? 'alert' : 'status'}
      aria-live={failed ? undefined : 'polite'}
    >
      <h1 className="mt-[18px] mb-3 text-[clamp(30px,5vw,50px)] tracking-tight">
        {failed ? 'Không thể tải bộ câu hỏi' : 'Đang tải bộ câu hỏi…'}
      </h1>
      <p className="lead mb-10 max-w-[620px] text-[17px] text-muted max-[760px]:mb-[22px]">
        {failed ? 'Vui lòng kiểm tra kết nối hoặc thử tải lại.' : 'Vui lòng chờ trong giây lát.'}
      </p>
      {failed && (
        <>
          <p className="sub text-sm text-muted">{error}</p>
          <div className="actions flex flex-wrap items-center gap-2 empty:hidden">
            <Button
              className={buttonClass('primary')}
              id="retry-bank"
              onClick={retry}
            >
              Tải lại trang
            </Button>
            <Link
              className={buttonClass()}
              id="back-home"
              to="/"
            >
              Về trang chủ
            </Link>
          </div>
        </>
      )}
    </main>
  );
}

export function PracticePage({
  cert,
  bank,
  mode,
}: {
  cert: Certificate;
  bank: ReadableQuestionBank;
  mode: PracticeMode;
}) {
  const session = useMemo(() => createPracticeSession(bank, mode), [bank, mode]);

  return (
    <StorageNoticeProvider>
      <MemoryProvider>
        <div
          id="app"
          data-cert-theme={cert.id}
          style={{ '--primary': cert.accent } as CSSProperties}
          className="min-h-screen"
        >
          {session.mode === 'learn' ? (
            <SessionBoundary<LearnSession> store={session.store}>
              {(state) => (
                <LearnPage
                  cert={cert}
                  bank={bank}
                  session={state}
                  store={session.store}
                />
              )}
            </SessionBoundary>
          ) : (
            <SessionBoundary<ExamSession> store={session.store}>
              {(state) => (
                <ExamPage
                  cert={cert}
                  bank={bank}
                  session={state}
                  store={session.store}
                />
              )}
            </SessionBoundary>
          )}
        </div>
      </MemoryProvider>
    </StorageNoticeProvider>
  );
}

function SessionBoundary<T>({
  store,
  children,
}: {
  store: SessionStore<T>;
  children: (session: T) => ReactNode;
}) {
  const session = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  useEffect(() => {
    store.initialize();
  }, [store]);
  return session === null ? <PracticeStatus /> : children(session);
}
