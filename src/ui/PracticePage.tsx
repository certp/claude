import { StorageNoticeProvider } from './StorageNotice';
import { buttonClass } from './classes';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { questionBankOptions } from '../catalog/queries';
import { certById } from '../catalog/certificates.js';
import { loadLearn } from '../learn/learn-session.js';
import { loadExam } from '../exam/exam-session.js';
import { LearnPage } from '../learn/LearnPage';
import { ExamPage } from '../exam/ExamPage';
import type {
  CertId,
  PracticeMode,
  QuestionBank,
  Certificate,
  LearnSession,
  ExamSession,
} from '../catalog/types';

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
      <p className="sub text-muted text-sm">{error}</p>
      <div className="actions flex flex-wrap items-center gap-2 empty:hidden">
        <button className={buttonClass('primary')} id="retry-bank" onClick={retry}>
          Thử lại
        </button>
        <Link className={buttonClass()} id="back-home" to="/">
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
    return <BankError error={query.error.message} retry={() => void query.refetch()} />;
  const certificate = certById(cert);
  if (!hydrated || !query.data || !certificate) return <LoadingPractice />;
  return (
    <PracticeSession key={cert + ':' + mode} cert={certificate} bank={query.data} mode={mode} />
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
  // Session recovery may write a storage journal, so run it after mount,
  // not in a React render or an impure lazy state initializer.
  const [ready, setReady] = useState<
    { mode: 'learn'; initial: LearnSession } | { mode: 'exam'; initial: ExamSession } | null
  >(null);
  useEffect(() => {
    // Recovery synchronizes with a persisted browser journal, which can write to storage.
    // oxlint-disable-next-line react/set-state-in-effect
    setReady(
      mode === 'learn' ? { mode, initial: loadLearn(bank) } : { mode, initial: loadExam(bank) },
    );
  }, [bank, mode]);
  if (!ready) return <LoadingPractice />;
  return (
    <StorageNoticeProvider>
      <div id="app" className="min-h-screen">
        {ready.mode === 'learn' ? (
          <LearnPage cert={cert} bank={bank} initial={ready.initial} />
        ) : (
          <ExamPage cert={cert} bank={bank} initial={ready.initial} />
        )}
      </div>
    </StorageNoticeProvider>
  );
}
