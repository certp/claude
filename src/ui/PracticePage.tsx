import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';

import { certById } from '../catalog/certificates.ts';
import { questionBankOptions } from '../catalog/queries';
import type {
  CertId,
  PracticeMode,
  QuestionBank,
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
import { StorageNoticeProvider } from './StorageNotice';

function LoadingPractice() {
  return (
    <main
      className="home mx-auto max-w-[1100px] px-5 pt-[clamp(32px,7vw,88px)] pb-14 max-[760px]:px-3.5 max-[760px]:py-6"
      role="status"
      aria-live="polite"
    >
      <h1 className="mt-[18px] mb-3 text-[clamp(30px,5vw,50px)] tracking-tight">
        Đang tải bộ câu hỏi…
      </h1>
      <p className="lead mb-10 max-w-[620px] text-[17px] text-muted max-[760px]:mb-[22px]">
        Vui lòng chờ trong giây lát.
      </p>
    </main>
  );
}

function BankError({ error, retry }: { error: string; retry: () => void }) {
  return (
    <main
      className="home mx-auto max-w-[1100px] px-5 pt-[clamp(32px,7vw,88px)] pb-14 max-[760px]:px-3.5 max-[760px]:py-6"
      role="alert"
    >
      <h1 className="mt-[18px] mb-3 text-[clamp(30px,5vw,50px)] tracking-tight">
        Không thể tải bộ câu hỏi
      </h1>
      <p className="lead mb-10 max-w-[620px] text-[17px] text-muted max-[760px]:mb-[22px]">
        Vui lòng kiểm tra kết nối hoặc thử tải lại.
      </p>
      <p className="sub text-sm text-muted">{error}</p>
      <div className="actions flex flex-wrap items-center gap-2 empty:hidden">
        <button
          className={buttonClass('primary')}
          id="retry-bank"
          onClick={retry}
        >
          Thử lại
        </button>
        <Link
          className={buttonClass()}
          id="back-home"
          to="/"
        >
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}

const subscribeHydration = () => () => {};

const clientHydrated = () => true;

const serverHydrated = () => false;

export function PracticePage({ cert, mode }: { cert: CertId; mode: PracticeMode }) {
  // GitHub Pages is static. Only start the relative bank request in the browser,
  // after the server-rendered shell is hydrated.
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
  const query = useQuery({ ...questionBankOptions(cert), enabled: hydrated });
  if (query.isError)
    return (
      <BankError
        error={query.error.message}
        retry={() => void query.refetch()}
      />
    );
  const certificate = certById(cert);
  if (!hydrated || !query.data || !certificate) return <LoadingPractice />;
  return (
    <PracticeSession
      key={cert + ':' + mode}
      cert={certificate}
      bank={query.data}
      mode={mode}
    />
  );
}

function PracticeSession({
  cert,
  bank,
  mode,
}: {
  cert: Certificate;
  bank: QuestionBank;
  mode: PracticeMode;
}) {
  const session = useMemo(() => createPracticeSession(bank, mode), [bank, mode]);

  return (
    <StorageNoticeProvider>
      <MemoryProvider>
        <div
          id="app"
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
  return session === null ? <LoadingPractice /> : children(session);
}
