import { ChartNoAxesCombined, X } from 'lucide-react';
import { lazy, Suspense, useRef, useState } from 'react';

import type { QuestionBank } from '../catalog/types';
import { Button } from '../ui/components/button';

const Overview = lazy(() => import('./MemoryOverviewCharts'));

export function MemoryOverviewDialog({
  bank,
  deadline,
}: {
  bank: QuestionBank;
  deadline?: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  function close() {
    dialog.current?.close();
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <Button
        ref={trigger}
        id="memory-overview"
        variant="outline"
        size="sm"
        className="gap-1 px-2"
        aria-label="Thống kê ghi nhớ"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="memory-overview-dialog"
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        <ChartNoAxesCombined
          className="size-4"
          aria-hidden="true"
        />
        <span className="max-[359px]:sr-only">Thống kê</span>
      </Button>
      <dialog
        ref={dialog}
        id="memory-overview-dialog"
        data-settings-popup
        aria-labelledby="memory-overview-title"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="fixed inset-0 m-auto h-fit max-h-[calc(100dvh_-_32px)] w-[calc(100%_-_32px)] max-w-[760px] overflow-hidden rounded-2xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/40"
      >
        <div className="grid max-h-[calc(100dvh_-_34px)] min-h-0 grid-rows-[auto_minmax(0,1fr)]">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <h2
                id="memory-overview-title"
                className="text-base font-semibold"
              >
                Thống kê ghi nhớ
              </h2>
              <p className="text-xs text-muted-foreground">Toàn bộ chứng chỉ</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Đóng thống kê"
              onClick={close}
            >
              <X
                className="size-5"
                aria-hidden="true"
              />
            </Button>
          </div>
          <div className="grid min-h-0 gap-3 overflow-y-auto overscroll-contain bg-background p-3 sm:gap-4 sm:p-4">
            {open && (
              <Suspense fallback={<p role="status">Đang tải biểu đồ…</p>}>
                <Overview
                  bank={bank}
                  deadline={deadline}
                />
              </Suspense>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
