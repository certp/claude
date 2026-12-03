import type { ReactNode } from 'react';

import type { QuestionBank } from '../catalog/types';
import { useUiTranslation } from '../core/i18n';
import { ExamDeadline } from '../memory/ExamDeadline';
import { MemoryOverviewDialog } from '../memory/MemoryOverviewDialog';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { Progress, ProgressTrack } from '../ui/components/progress';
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
    <Card className="stats grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1 rounded-xl border border-border bg-card px-2.5 py-1.5 max-[760px]:grid-cols-[minmax(0,1fr)_auto_auto] max-[760px]:items-center max-[760px]:gap-x-1.5 max-[760px]:border-0 max-[760px]:bg-workspace max-[760px]:px-0 max-[760px]:py-0 max-[760px]:shadow-none min-[1200px]:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="col-start-1 row-start-1 min-w-0 max-[760px]:col-start-2 max-[760px]:row-start-2">
        <ExamDeadline
          deadline={s.examDeadline}
          onChange={setExamDeadline}
        />
      </div>
      <div className="col-start-2 row-start-1 justify-self-end max-[760px]:col-start-3 max-[760px]:row-start-2 min-[1200px]:col-start-3">
        <MemoryOverviewDialog
          bank={bank}
          deadline={s.examDeadline}
        />
      </div>
      <div className="col-span-full row-start-1 flex min-w-0 items-center gap-3 px-1 min-[761px]:contents">
        <div className="col-span-full row-start-2 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs min-[1200px]:col-span-1 min-[1200px]:col-start-2 min-[1200px]:row-start-1 min-[1200px]:min-h-8 min-[1200px]:gap-3">
          <span className="font-semibold tabular-nums max-[760px]:text-sm max-[760px]:leading-4">
            {t('learn.completed', { completed, total: n })}
          </span>
          <div className="flex flex-wrap items-center gap-2 tabular-nums max-[760px]:sr-only">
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
          className="col-span-full min-w-0 flex-1"
        >
          <ProgressTrack className="flex h-1.5 max-[760px]:h-2 max-[760px]:bg-primary/15">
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
      {filter && <div className="col-start-1 row-start-2 min-w-0 min-[761px]:hidden">{filter}</div>}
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
