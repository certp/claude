import { Link } from '@tanstack/react-router';
import { Bookmark, Eraser, LayoutGrid, X } from 'lucide-react';
import type { CSSProperties } from 'react';
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import type {
  Certificate,
  QuestionBank,
  Question,
  ExamRunSession,
  ExamSession,
} from '../catalog/types';
import { displayedQuestion } from '../core/question-session.ts';
import type { SessionAction } from '../core/session-store';
import { fmtTime } from '../core/utils.ts';
import { buttonClass, segmentClass } from '../ui/classes';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { QuestionMap, Progress } from '../ui/PracticeLayout';
import { QuestionCard } from '../ui/QuestionCard';
import { useKeyboard, useQuestionNavigation } from '../ui/usePractice';
import { exSel } from './exam-session.ts';

const mobileQuery = '(max-width: 900px)';

function subscribeMobile(onChange: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function isMobile() {
  return window.matchMedia(mobileQuery).matches;
}

function Timer({ start }: { start: number }) {
  const [elapsed, setElapsed] = useState(() => fmtTime((Date.now() - start) / 1000));
  useEffect(() => {
    const tick = () => setElapsed(fmtTime((Date.now() - start) / 1000));

    tick();
    const handle = setInterval(tick, 1000);

    return () => clearInterval(handle);
  }, [start]);
  return (
    <span className="timer inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-surface-alt px-2.5 py-2 text-sm font-semibold tabular-nums">
      <Icon name="clock" />
      <span id="timer">{elapsed}</span>
    </span>
  );
}

export function ExamRun({
  cert,
  bank,
  session: s,
  update,
  onSubmit,
}: {
  cert: Certificate;
  bank: QuestionBank;
  session: ExamRunSession;
  update: (action: SessionAction<ExamSession>) => boolean;
  onSubmit: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const mobile = useSyncExternalStore(subscribeMobile, isMobile, () => false);
  const sheet = useRef<HTMLDialogElement>(null);
  const { mapOpen, setMapOpen, card, go, select } = useQuestionNavigation(bank, update);
  const questions = bank.byId,
    id = s.ids[s.idx],
    q: Question = displayedQuestion(questions[id], s),
    n = s.ids.length;
  const selected = exSel(s, id);
  const flagged = s.flagged ?? [];
  const marked = flagged.includes(id);
  const items = s.ids.map((id) => ({
    id,
    m: questions[id].m,
    cls: exSel(s, id).length ? 'done' : '',
    flagged: flagged.includes(id),
  }));

  const answered = items.filter((item) => item.cls === 'done').length;
  const left = n - answered;
  const nextUnanswered = items.findIndex((item, index) => index !== s.idx && item.cls !== 'done');
  const nextFlagged = items.findIndex((item, index) => index !== s.idx && item.flagged);

  useEffect(() => {
    const dialog = sheet.current;
    if (!dialog || !mobile || !mapOpen) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [mobile, mapOpen]);

  function toggleFlag() {
    update((state) => {
      if (state.phase !== 'run') return null;
      const flags = state.flagged ?? [];

      return {
        ...state,
        flagged: flags.includes(id) ? flags.filter((item) => item !== id) : [...flags, id],
      };
    });
  }

  function clearAnswer() {
    update((state) => {
      if (state.phase !== 'run') return null;
      const ans = { ...state.ans };
      delete ans[id];
      return { ...state, ans };
    });
  }

  useKeyboard(
    (e) => {
      if (e.key === 'ArrowRight') go(s.idx + 1);
      else if (e.key === 'ArrowLeft') go(s.idx - 1);
      else if (/^[1-9]$/.test(e.key) && q.o[+e.key - 1]) select(q.o[+e.key - 1].k);
    },
    confirm || (mobile && mapOpen),
  );
  const navigator = (
    <QuestionMap
      items={items}
      current={s.idx}
      count={`${answered}/${n}`}
      onGo={(index) => {
        sheet.current?.close();
        go(index);
      }}
      mode="run"
      open={mapOpen}
      setOpen={setMapOpen}
      sheet={mobile}
    />
  );

  return (
    <div
      className="min-h-screen min-[1200px]:flex min-[1200px]:h-dvh min-[1200px]:flex-col min-[1200px]:overflow-hidden"
      style={{ '--accent': cert.accent } as CSSProperties}
    >
      <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-card shadow-sm">
        <div className="mx-auto flex max-w-[1760px] items-center gap-2 px-3 py-2 sm:gap-3 sm:px-6">
          <Link
            id="btn-home"
            to="/"
            aria-label="Về trang chọn chứng chỉ"
            className="grid size-11 shrink-0 place-items-center rounded-lg border border-border sm:size-9"
          >
            <Icon name="back" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-muted-foreground">
              {cert.code} · Thi thử
            </p>
            <p className="truncate text-sm font-bold">{cert.name}</p>
          </div>
          <div className="hidden gap-1 rounded-lg bg-secondary p-1 sm:flex">
            {['learn', 'exam'].map((mode) => (
              <Link
                key={mode}
                to="/$cert/$mode/"
                params={{ cert: cert.id, mode }}
                data-mode={mode}
                aria-current={mode === 'exam' ? 'page' : undefined}
                className={segmentClass(mode === 'exam')}
              >
                {mode === 'learn' ? 'Học' : 'Thi'}
              </Link>
            ))}
          </div>
          <Timer start={s.start} />
          <Button
            className={buttonClass('primary', 'min-h-11 px-3 sm:min-h-9')}
            id="btn-submit"
            onClick={() => setConfirm(true)}
          >
            Nộp bài
          </Button>
        </div>
        <div className="mx-auto flex max-w-[1760px] items-center gap-3 px-3 pb-2 text-xs sm:px-6">
          <span className="shrink-0 font-semibold tabular-nums">
            Câu {s.idx + 1}/{n}
          </span>
          <div className="min-w-0 flex-1">
            <Progress value={(answered / n) * 100} />
          </div>
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {answered}/{n} đã làm
          </span>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1760px] grid-cols-1 items-start gap-4 px-3 py-4 min-[901px]:grid-cols-[220px_minmax(0,1fr)] min-[901px]:gap-4 min-[901px]:p-4 min-[1200px]:grid-cols-[180px_minmax(0,1fr)_220px] min-[1200px]:w-full min-[1200px]:min-h-0 min-[1200px]:flex-1 min-[1200px]:overflow-hidden min-[1200px]:[&>.side]:static min-[1200px]:[&>.side]:max-h-full min-[1440px]:grid-cols-[240px_minmax(0,1fr)_280px] min-[1440px]:gap-6 min-[1440px]:p-6 min-[1536px]:grid-cols-[270px_minmax(0,1fr)_300px]">
        {!mobile && navigator}
        <main
          className="mx-auto w-full max-w-[1000px] min-w-0 pb-24 min-[901px]:pb-0 min-[1200px]:flex min-[1200px]:h-full min-[1200px]:min-h-0 min-[1200px]:flex-col"
          id="main-slot"
        >
          <Card
            ref={card}
            className="panel qcard min-w-0 scroll-mt-32 rounded-2xl p-4 min-[1440px]:p-8 sm:p-5 min-[1200px]:min-h-0 min-[1200px]:flex-1 min-[1200px]:overflow-y-auto min-[1200px]:overscroll-contain"
            data-question-scroll
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <p className="text-xs font-medium text-muted-foreground">
                Câu hỏi {s.idx + 1} / {n}
              </p>
              <Button
                id="btn-flag"
                variant="outline"
                aria-pressed={marked}
                onClick={toggleFlag}
                className={
                  marked
                    ? 'min-h-11 border-warn bg-warn text-warn-foreground hover:bg-warn hover:text-warn-foreground'
                    : 'min-h-11 text-muted-foreground'
                }
              >
                <Bookmark className={marked ? 'size-4 fill-current' : 'size-4'} />
                {marked ? 'Đã đánh dấu' : 'Đánh dấu'}
              </Button>
            </div>
            <QuestionCard
              question={q}
              number={s.idx + 1}
              selected={selected}
              mode="exam"
              onSelect={select}
            />
            <div className="mt-4 flex items-center justify-between gap-2">
              <span
                className="text-xs text-muted-foreground"
                role="status"
              >
                Đã chọn {selected.length}/{q.m} đáp án
              </span>
              <Button
                id="btn-clear-answer"
                variant="ghost"
                className="min-h-11 text-muted-foreground"
                disabled={!selected.length}
                onClick={clearAnswer}
              >
                <Eraser className="size-4" />
                Xóa chọn
              </Button>
            </div>
          </Card>
          <nav
            aria-label="Điều hướng câu hỏi"
            className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 items-center gap-2 border-t border-border bg-card px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] min-[901px]:static min-[901px]:mt-4 min-[901px]:grid-cols-2 min-[901px]:rounded-xl min-[901px]:border min-[901px]:p-3 min-[1200px]:shrink-0"
          >
            <Button
              className={buttonClass('default', 'min-h-11 px-2')}
              id="btn-prev"
              disabled={s.idx === 0}
              onClick={() => go(s.idx - 1)}
            >
              <Icon name="arrowL" />
              Trước
            </Button>
            <Button
              variant="outline"
              id="exam-map-open"
              className="min-h-11 px-2 min-[901px]:hidden"
              onClick={() => setMapOpen(true)}
              aria-haspopup="dialog"
            >
              <LayoutGrid className="size-4" />
              {s.idx + 1}/{n}
            </Button>
            <Button
              className={buttonClass('primary', 'min-h-11 px-2')}
              id="btn-next"
              disabled={s.idx === n - 1}
              onClick={() => go(s.idx + 1)}
            >
              Tiếp <Icon name="arrowR" />
            </Button>
          </nav>
        </main>
        <aside
          id="exam-desktop-overview"
          aria-label="Tổng quan bài thi"
          className="hidden max-h-full min-w-0 gap-4 overflow-x-hidden overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-sm min-[1200px]:grid"
        >
          <div>
            <h2 className="text-sm font-semibold">Tổng quan bài thi</h2>
            <p className="mt-1 text-xs text-muted-foreground">Theo dõi tiến độ trực tiếp</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-primary-soft p-3">
              <p className="text-xl font-bold text-primary tabular-nums">{answered}</p>
              <p className="text-xs text-muted-foreground">Đã làm</p>
            </div>
            <div className="rounded-lg bg-secondary p-3">
              <p className="text-xl font-bold tabular-nums">{left}</p>
              <p className="text-xs text-muted-foreground">Chưa làm</p>
            </div>
            <div className="col-span-2 flex items-center justify-between rounded-lg bg-warn-soft p-3">
              <span className="text-sm font-medium text-warn">Đã đánh dấu</span>
              <span className="font-bold text-warn tabular-nums">{flagged.length}</span>
            </div>
          </div>
          <Progress value={(answered / n) * 100} />
          <div className="grid gap-2 border-t border-border pt-4">
            <Button
              variant="outline"
              disabled={nextUnanswered < 0}
              onClick={() => go(nextUnanswered)}
            >
              Đến câu chưa làm
            </Button>
            <Button
              variant="outline"
              disabled={nextFlagged < 0}
              onClick={() => go(nextFlagged)}
            >
              Đến câu đánh dấu
            </Button>
          </div>
          <div className="grid gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
            <h3 className="font-semibold text-foreground">Phím tắt</h3>
            <div className="flex justify-between gap-2">
              <span>Chọn đáp án</span>
              <kbd className="rounded border border-border px-2">1–9</kbd>
            </div>
            <div className="flex justify-between gap-2">
              <span>Đổi câu hỏi</span>
              <kbd className="rounded border border-border px-2">← →</kbd>
            </div>
          </div>
        </aside>
      </div>
      {mobile && (
        <dialog
          ref={sheet}
          aria-labelledby="exam-map-title"
          onClose={() => setMapOpen(false)}
          className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[80dvh] w-full max-w-full min-w-0 overflow-x-hidden overflow-y-auto rounded-t-2xl border border-border bg-card p-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-foreground shadow-xl backdrop:bg-black/50"
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-2">
            <h2
              id="exam-map-title"
              className="font-semibold"
            >
              Điều hướng bài thi
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Đóng danh sách câu hỏi"
              onClick={() => sheet.current?.close()}
            >
              <X className="size-5" />
            </Button>
          </div>
          {mapOpen && navigator}
        </dialog>
      )}
      {confirm && (
        <ConfirmDialog
          title="Nộp bài thi?"
          confirmLabel="Nộp bài"
          cancelLabel="Làm tiếp"
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            onSubmit();
          }}
        >
          {left ? (
            <>
              Bạn còn <b>{left}</b> câu chưa làm (Đã làm {answered}/{n}). Các câu chưa làm sẽ bị
              tính là sai.
            </>
          ) : (
            <>
              Bạn đã trả lời đủ {n}/{n} câu.
            </>
          )}
          <br />
          Bạn có chắc chắn muốn nộp bài?
        </ConfirmDialog>
      )}
    </div>
  );
}
