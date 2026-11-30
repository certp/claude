import React from 'react';

import { useMemoryStats } from './useMemory';

export function MemoryTag({ cert, id }: { cert: string; id: string }) {
  const tag = useMemoryStats(cert, id);
  if (tag.error)
    return (
      <span className="memory-tag inline-flex flex-wrap items-center gap-1 rounded-lg border border-line bg-surface-alt px-2 py-1 text-xs font-semibold text-ink">
        Không đọc được thống kê
      </span>
    );
  return (
    <span
      className={
        'memory-tag inline-flex flex-wrap items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold text-ink ' +
        (tag.status === 'wrong'
          ? 'wrong border-bad bg-bad-soft'
          : tag.status === 'forgotten' || tag.status === 'stale'
            ? tag.status + ' border-warn bg-warn-soft'
            : tag.status === 'good'
              ? 'good border-ok bg-ok-soft'
              : tag.status + ' border-line bg-surface-alt')
      }
      title="Thống kê tích lũy từ Học và Thi"
    >
      {tag.label} · <span className="memory-wrong text-bad">Sai {tag.wrong}</span> ·{' '}
      <span className="memory-right text-ok">Đúng {tag.right}</span>
    </span>
  );
}
