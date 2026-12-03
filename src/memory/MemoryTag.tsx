import React from 'react';

import { useUiTranslation } from '../core/i18n';
import { cn } from '../ui/utils';
import { useMemoryStats } from './useMemory';

export function MemoryTag({ cert, id, deadline }: { cert: string; id: string; deadline?: number }) {
  const { t } = useUiTranslation();
  const tag = useMemoryStats(cert, id, deadline);
  const empty = tag.right === 0 && tag.wrong === 0;
  if (tag.error)
    return (
      <span className="memory-tag inline-flex flex-wrap items-center gap-1 rounded-lg border border-line bg-surface-alt px-2 py-1 text-xs font-semibold text-ink max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:p-0 max-[760px]:font-medium">
        {t('memory.statsError')}
      </span>
    );
  return (
    <span
      className={
        'memory-tag inline-flex flex-wrap items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold text-ink max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:p-0 max-[760px]:font-medium ' +
        (tag.status === 'wrong'
          ? 'wrong border-bad bg-bad-soft'
          : tag.status === 'forgotten' || tag.status === 'stale'
            ? tag.status + ' border-warn bg-warn-soft'
            : tag.status === 'good'
              ? 'good border-ok bg-ok-soft'
              : tag.status + ' border-line bg-surface-alt')
      }
      title={t('memory.tagHelp')}
    >
      {tag.label}
      <span
        className={cn('inline-flex flex-wrap items-center gap-1', empty && 'max-[760px]:sr-only')}
      >
        ·{' '}
        <span className="memory-wrong text-bad">
          {t('learn.incorrectCount', { count: tag.wrong })}
        </span>{' '}
        ·{' '}
        <span className="memory-right text-ok">
          {t('learn.correctCount', { count: tag.right })}
        </span>
      </span>
      {tag.reviewLabel && <span>· {tag.reviewLabel}</span>}
      {tag.readiness === 'ready' && <span className="text-ok">{t('memory.expectedReady')}</span>}
      {tag.readiness === 'review' && <span className="text-warn">{t('memory.reviewBefore')}</span>}
    </span>
  );
}
