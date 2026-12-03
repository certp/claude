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
import { useUiTranslation } from '../core/i18n';
import { createPracticeSession } from '../core/practice-session';
import type { SessionStore } from '../core/session-store';
import { ExamPage } from '../exam/ExamPage';
import { LearnPage } from '../learn/LearnPage';
import { MemoryProvider } from '../memory/MemoryProvider';
import { Button, buttonVariants } from './components/button';
import { StorageNoticeProvider } from './StorageNotice';

export function PracticeStatus({ error, retry }: { error?: string; retry?: () => void }) {
  const { t } = useUiTranslation();
  const failed = error !== undefined;

  return (
    <main
      className="home mx-auto max-w-[1100px] px-5 pt-[clamp(32px,7vw,88px)] pb-14 max-[760px]:px-3.5 max-[760px]:py-6"
      role={failed ? 'alert' : 'status'}
      aria-live={failed ? undefined : 'polite'}
    >
      <h1 className="mt-4 mb-3 text-[clamp(30px,5vw,50px)] tracking-tight">
        {failed ? t('loading.bankError') : t('loading.bank')}
      </h1>
      <p className="lead mb-10 max-w-[620px] text-[17px] text-muted max-[760px]:mb-6">
        {failed ? t('loading.checkNetwork') : t('loading.wait')}
      </p>
      {failed && (
        <>
          <p className="sub text-sm text-muted">{t(error)}</p>
          <div className="actions flex flex-wrap items-center gap-2 empty:hidden">
            <Button
              variant="default"
              id="retry-bank"
              onClick={retry}
            >
              {t('common.reload')}
            </Button>
            <Link
              className={buttonVariants({ variant: 'outline' })}
              id="back-home"
              to="/"
            >
              {t('common.home')}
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
          className="min-h-screen bg-background max-[760px]:bg-workspace"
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
