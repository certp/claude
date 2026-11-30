import { ChartNoAxesCombined, X } from 'lucide-react';
import { useRef, useState } from 'react';

import type { QuestionBank } from '../catalog/types';
import { Button } from '../ui/components/button';
import { MEMORY_LEVELS, type MemoryLevel } from './memory-overview';
import { useMemoryOverview } from './useMemory';

const levelColors: Record<MemoryLevel, string> = {
  new: 'bg-slate-300',
  weak: 'bg-red-500',
  learning: 'bg-amber-400',
  stale: 'bg-blue-500',
  good: 'bg-emerald-500',
};

type Segment = { label: string; count: number; color: string };

function levelSegments(levels: Record<MemoryLevel, number>): Segment[] {
  return (Object.keys(MEMORY_LEVELS) as MemoryLevel[]).map((level) => ({
    label: MEMORY_LEVELS[level],
    count: levels[level],
    color: levelColors[level],
  }));
}

function Distribution({ segments }: { segments: Segment[] }) {
  const total = segments.reduce((sum, segment) => sum + segment.count, 0);

  return (
    <div className="grid min-w-0 gap-2">
      <div
        className="flex h-3 overflow-hidden rounded-full bg-secondary"
        aria-hidden="true"
      >
        {segments.map((segment) => (
          <div
            key={segment.label}
            className={segment.color}
            style={{ width: (total ? (segment.count / total) * 100 : 0) + '%' }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums">
        {segments.map((segment) => (
          <span
            key={segment.label}
            className="inline-flex items-center gap-1"
          >
            <span
              aria-hidden="true"
              className={'size-2 shrink-0 rounded-full ' + segment.color}
            />
            {segment.label}: {segment.count}
          </span>
        ))}
      </div>
    </div>
  );
}

function Overview({ bank, deadline }: { bank: QuestionBank; deadline?: number }) {
  const { overview, error } = useMemoryOverview(bank, deadline);
  if (error) return <p role="alert">Không đọc được lịch sử ghi nhớ.</p>;
  const { total, levels, readiness, due, domains } = overview;
  const coverage = total ? Math.round(((total - levels.new) / total) * 100) : 0;

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[
          { label: 'Đã học', value: total - levels.new + '/' + total },
          { label: 'Độ bao phủ', value: coverage + '%' },
          { label: 'Đến hạn ôn', value: due },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg border border-border p-3"
          >
            <p className="text-xs text-muted-foreground">{metric.label}</p>
            <p className="text-xl font-semibold tabular-nums">{metric.value}</p>
          </div>
        ))}
      </div>
      <section className="grid gap-2">
        <h3 className="text-sm font-semibold">Phân bố mức ghi nhớ</h3>
        <Distribution segments={levelSegments(levels)} />
      </section>
      {readiness && (
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">Sẵn sàng trước kỳ thi</h3>
          <Distribution
            segments={[
              { label: 'Dự kiến nhớ đến giờ thi', count: readiness.ready, color: levelColors.good },
              { label: 'Cần ôn trước thi', count: readiness.review, color: levelColors.learning },
              { label: 'Chưa học', count: readiness.unseen, color: levelColors.new },
            ]}
          />
          <p className="text-xs text-muted-foreground">
            Ước tính theo lịch ôn hiện tại, không phải xác suất đỗ.
          </p>
        </section>
      )}
      <section className="grid gap-3">
        <h3 className="text-sm font-semibold">Mức ghi nhớ theo domain</h3>
        {domains.map((domain) => (
          <div
            key={domain.id}
            className="grid gap-1.5"
          >
            <div className="flex items-start justify-between gap-2 text-sm">
              <span>{domain.label}</span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {domain.total} câu
              </span>
            </div>
            <Distribution segments={levelSegments(domain.levels)} />
          </div>
        ))}
      </section>
    </>
  );
}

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
        Thống kê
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
        className="fixed inset-0 m-auto h-fit max-h-[calc(100dvh_-_32px)] w-[calc(100%_-_32px)] max-w-[720px] overflow-hidden rounded-2xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/40"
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
          <div className="grid min-h-0 gap-5 overflow-y-auto overscroll-contain p-4">
            {open && <Overview bank={bank} deadline={deadline} />}
          </div>
        </div>
      </dialog>
    </>
  );
}
