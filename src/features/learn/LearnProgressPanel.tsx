import type { ReactNode } from 'react';

import type { QuestionBank } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { ExamDeadline } from '#/memory/ExamDeadline.tsx';
import { MemoryOverviewDialog } from '#/memory/MemoryOverviewDialog.tsx';
import { Button } from '#/ui/components/button.tsx';
import { Card } from '#/ui/components/card.tsx';
import { Progress, ProgressTrack } from '#/ui/components/progress.tsx';

import type { useLearnSession } from './useLearnSession';

type ProgressModel = Pick<
  ReturnType<typeof useLearnSession>,
  's' | 'st' | 'n' | 'setExamDeadline' | 'exit'
>;

export function LearnProgressPanel({
  bank,
  model,
  filter,
}: {
  bank: QuestionBank;
  model: ProgressModel;
  filter?: ReactNode;
}) {
  const { t } = useUiTranslation();
  const { s, st, n, setExamDeadline, exit } = model;
  const completed = st.ok + st.ko;

  return (
    <Card className="stats grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1 rounded-xl border border-border bg-card px-2.5 py-1.5 max-lg:grid-cols-[minmax(0,1fr)_auto_auto] max-lg:items-center max-lg:gap-x-1.5 max-lg:border-0 max-lg:bg-workspace max-lg:px-0 max-lg:py-0 max-lg:shadow-none md:max-lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] laptop:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="col-start-1 row-start-1 min-w-0 max-lg:col-start-2 max-lg:row-start-2 md:max-lg:col-start-3 md:max-lg:row-start-1">
        <ExamDeadline
          deadline={s.examDeadline}
          onChange={setExamDeadline}
        />
      </div>
      <div className="col-start-2 row-start-1 justify-self-end max-lg:col-start-3 max-lg:row-start-2 md:max-lg:col-start-4 md:max-lg:row-start-1 laptop:col-start-3">
        <MemoryOverviewDialog
          bank={bank}
          deadline={s.examDeadline}
        />
      </div>
      <div className="col-span-full row-start-1 flex min-w-0 items-center gap-3 px-1 md:max-lg:col-span-1 md:max-lg:col-start-1 md:max-lg:flex-col md:max-lg:items-stretch md:max-lg:gap-1 lg:contents">
        <div className="col-span-full row-start-2 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs laptop:col-span-1 laptop:col-start-2 laptop:row-start-1 laptop:min-h-8 laptop:gap-3">
          <span className="font-semibold tabular-nums max-lg:text-sm max-lg:leading-4">
            {t('learn.completed', { completed, total: n })}
          </span>
          <div className="flex flex-wrap items-center gap-2 tabular-nums max-lg:sr-only">
            <span className="text-ok">{t('learn.correctCount', { count: st.ok })}</span>
            <span className="text-bad">{t('learn.incorrectCount', { count: st.ko })}</span>
            <span className="text-muted">{t('exam.remaining', { count: st.left })}</span>
          </div>
        </div>
        <Progress
          aria-label={t('learn.progress')}
          value={n ? (completed / n) * 100 : 0}
          aria-valuetext={t('learn.progressValue', {
            completed,
            total: n,
            correct: st.ok,
            incorrect: st.ko,
            left: st.left,
          })}
          className="col-span-full min-w-0 flex-1 md:max-lg:w-full"
        >
          <ProgressTrack className="flex h-1.5 max-lg:h-2 max-lg:bg-primary/15">
            <div
              data-progress="correct"
              className="h-full shrink-0 bg-ok transition-[width] motion-reduce:transition-none"
              style={{ width: `${n ? (st.ok / n) * 100 : 0}%` }}
            />
            <div
              data-progress="incorrect"
              className="h-full shrink-0 bg-bad transition-[width] motion-reduce:transition-none"
              style={{ width: `${n ? (st.ko / n) * 100 : 0}%` }}
            />
          </ProgressTrack>
        </Progress>
      </div>
      {filter && (
        <div className="col-start-1 row-start-2 min-w-0 md:max-lg:col-start-2 md:max-lg:row-start-1 lg:hidden">
          {filter}
        </div>
      )}
      {s.retry && (
        <Button
          variant="outline"
          className="col-span-full"
          id="btn-retry-exit"
          onClick={exit}
        >
          {t('learn.returnAll')}
        </Button>
      )}
    </Card>
  );
}
