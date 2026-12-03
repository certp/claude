import { Link } from '@tanstack/react-router';
import { Bookmark, Eraser } from 'lucide-react';

import type { Certificate } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { segmentClass } from '#/practice/classes.ts';
import { Button } from '#/ui/components/button.tsx';
import { Icon } from '#/ui/Icon.tsx';
import { Progress } from '#/practice/Progress.tsx';

import { ExamTimer } from './ExamTimer.tsx';

export function ExamRunHeader({
  cert,
  start,
  pending,
  answered,
  n,
  left,
  marked,
  canClear,
  toggleFlag,
  clearAnswer,
  onSubmit,
}: {
  cert: Certificate;
  start: number;
  pending: boolean;
  answered: number;
  n: number;
  left: number;
  marked: boolean;
  canClear: boolean;
  toggleFlag: () => void;
  clearAnswer: () => void;
  onSubmit: () => void;
}) {
  const { t } = useUiTranslation();

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-card shadow-sm">
      <div className="mx-auto flex max-w-[1760px] items-center gap-2 px-3 py-1.5 min-[1800px]:max-w-[1840px] sm:gap-3 sm:px-6">
        <Link
          id="btn-home"
          to="/"
          aria-label={t('common.backToCerts')}
          className="grid size-11 shrink-0 place-items-center rounded-lg border border-muted text-foreground sm:size-9"
        >
          <Icon name="back" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-foreground">
            {cert.code} · {t('exam.mock')}
          </p>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">
            {cert.name}
          </p>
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
              {mode === 'learn' ? t('common.learn') : t('common.exam')}
            </Link>
          ))}
        </div>
        <ExamTimer start={start} />
        <Button
          variant="default"
          className="min-h-11 px-3 font-semibold sm:min-h-9"
          id="btn-submit"
          disabled={pending}
          onClick={onSubmit}
        >
          {pending ? t('exam.grading') : t('exam.submit')}
        </Button>
      </div>
      <div className="mx-auto flex max-w-[1760px] items-center gap-2 px-3 pb-1.5 text-xs min-[1800px]:max-w-[1840px] sm:gap-3 sm:px-6">
        <div className="grid min-w-0 flex-1 gap-1">
          <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs tabular-nums">
            <span className="font-semibold">
              {t('exam.progress', { answered, total: n })}
            </span>
            <span className="text-muted-foreground">
              {t('exam.remaining', { count: left })}
            </span>
          </div>
          <Progress value={(answered / n) * 100} />
        </div>
        <Button
          id="btn-flag"
          variant="outline"
          aria-label={marked ? t('exam.unflag') : t('common.flag')}
          title={marked ? t('exam.unflag') : t('common.flag')}
          size="icon"
          aria-pressed={marked}
          onClick={toggleFlag}
          className={
            marked
              ? 'size-11 border-warn bg-warn text-warn-foreground hover:bg-warn hover:text-warn-foreground sm:size-9'
              : 'size-11 border-muted text-foreground sm:size-9'
          }
        >
          <Bookmark className={marked ? 'size-4 fill-current' : 'size-4'} />
        </Button>
        <Button
          id="btn-clear-answer"
          variant="outline"
          size="icon"
          aria-label={t('exam.clearSelection')}
          title={t('exam.clearSelection')}
          className="size-11 border-muted text-foreground disabled:bg-secondary disabled:text-gray-ink disabled:opacity-100 sm:size-9"
          disabled={!canClear}
          onClick={clearAnswer}
        >
          <Eraser className="size-4" />
        </Button>
      </div>
    </header>
  );
}
