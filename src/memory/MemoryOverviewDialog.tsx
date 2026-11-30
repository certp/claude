import { ChartNoAxesCombined, X } from 'lucide-react';
import { useRef, useState } from 'react';

import type { QuestionBank } from '../catalog/types';
import { Button } from '../ui/components/button';
import { MEMORY_LEVELS, type MemoryLevel, type memoryOverview } from './memory-overview';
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

type OverviewData = ReturnType<typeof memoryOverview>;

function readinessSegments(readiness: NonNullable<OverviewData['readiness']>): Segment[] {
  return [
    { label: 'Sẵn sàng', count: readiness.ready, color: levelColors.good },
    { label: 'Cần ôn', count: readiness.review, color: levelColors.learning },
    { label: 'Chưa học', count: readiness.unseen, color: levelColors.new },
  ];
}

function Forecast({ data }: { data: OverviewData }) {
  const x = (at: number) => 38 + ((at - data.now) / data.horizon) * 306;
  const y = (score: number) => 138 - score * 120;
  const path = data.forecast
    .map((point, i) => (i ? 'L' : 'M') + x(point.at) + ' ' + y(point.score))
    .join(' ');
  const deadline = data.deadline;
  const duration = Math.round((data.horizon / 3_600_000) * 10) / 10;

  return (
    <section className="grid gap-2">
      <h3 className="text-sm font-semibold">Dự báo ghi nhớ</h3>
      <svg
        viewBox="0 0 360 165"
        className="w-full"
        role="img"
        aria-label="Điểm ghi nhớ ước tính theo thời gian nếu không ôn thêm"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((value) => (
          <g key={value}>
            <line
              x1="38"
              x2="344"
              y1={y(value)}
              y2={y(value)}
              stroke="currentColor"
              opacity=".12"
            />
            <text
              x="32"
              y={y(value) + 3}
              textAnchor="end"
              fontSize="10"
              fill="currentColor"
            >
              {Math.round(value * 100)}
            </text>
          </g>
        ))}
        <path
          d={path + ' L344 138 L38 138 Z'}
          fill="#10b981"
          opacity=".12"
        />
        <path
          d={path}
          stroke="#059669"
          strokeWidth="2"
          fill="none"
        />
        {deadline !== undefined && (
          <g>
            <line
              x1={x(deadline)}
              x2={x(deadline)}
              y1="14"
              y2="138"
              stroke="#d97706"
              strokeDasharray="4 3"
            />
            <text
              x={Math.min(x(deadline) + 3, 344)}
              y="11"
              textAnchor={x(deadline) > 285 ? 'end' : 'start'}
              fontSize="10"
              fill="#b45309"
            >
              Giờ thi
            </text>
          </g>
        )}
        <text
          x="38"
          y="155"
          fontSize="10"
          fill="currentColor"
        >
          Hiện tại
        </text>
        <text
          x="344"
          y="155"
          textAnchor="end"
          fontSize="10"
          fill="currentColor"
        >
          +{duration}h
        </text>
      </svg>
      <p className="text-xs text-muted-foreground">
        Điểm 0–100 của toàn bộ ngân hàng câu hỏi nếu không ôn thêm, không phải xác suất đỗ.
      </p>
    </section>
  );
}

function Workload({ counts }: { counts: number[] }) {
  const maximum = Math.max(1, ...counts);
  const labels = ['Ngay', '≤1h', '1–3h', '3–6h', '>6h'];

  return (
    <section className="grid gap-2">
      <h3 className="text-sm font-semibold">Khối lượng ôn tập</h3>
      <div className="grid grid-cols-5 gap-2">
        {counts.map((count, i) => (
          <div
            key={labels[i]}
            className="grid min-w-0 gap-1 text-center text-xs tabular-nums"
          >
            <span>{count}</span>
            <div className="flex h-16 items-end justify-center">
              <div
                className="w-3/4 rounded-t bg-primary"
                style={{ height: (count / maximum) * 100 + '%' }}
                aria-hidden="true"
              />
            </div>
            <span>{labels[i]}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Mỗi câu đã lên lịch chỉ xuất hiện một lần; câu chưa học không nằm trong biểu đồ này.
      </p>
    </section>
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
      <Forecast data={overview} />
      {readiness && (
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">Sẵn sàng trước kỳ thi</h3>
          <Distribution segments={readinessSegments(readiness)} />
          <p className="text-xs text-muted-foreground">
            Sẵn sàng khi đã ôn cách quãng đủ lần và điểm ghi nhớ dự báo đạt ít nhất 80/100.
          </p>
        </section>
      )}
      <section className="grid gap-3">
        <h3 className="text-sm font-semibold">
          {readiness ? 'Mức sẵn sàng theo domain' : 'Mức ghi nhớ theo domain'}
        </h3>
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
            <Distribution
              segments={
                domain.readiness
                  ? readinessSegments(domain.readiness)
                  : levelSegments(domain.levels)
              }
            />
          </div>
        ))}
      </section>
      <Workload counts={overview.workload} />
      <section className="grid gap-2">
        <h3 className="text-sm font-semibold">Phân bố mức ghi nhớ</h3>
        <Distribution segments={levelSegments(levels)} />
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
            {open && (
              <Overview
                bank={bank}
                deadline={deadline}
              />
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
