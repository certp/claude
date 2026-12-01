import type { QuestionBank } from '../catalog/types';
import { ExamDeadline } from '../memory/ExamDeadline';
import { MemoryOverviewDialog } from '../memory/MemoryOverviewDialog';
import { buttonClass } from '../ui/classes';
import { Button } from '../ui/components/button';
import type { useLearnSession } from './useLearnSession';

type ProgressModel = Pick<
  ReturnType<typeof useLearnSession>,
  's' | 'st' | 'n' | 'memoryOptions' | 'setExamDeadline' | 'changeFilter' | 'exit'
>;

export function LearnProgressPanel({ bank, model }: { bank: QuestionBank; model: ProgressModel }) {
  const { s, st, n, memoryOptions, setExamDeadline, changeFilter, exit } = model;
  const examRisk = memoryOptions.find((option) => option.value === 'exam-risk')?.count ?? 0;
  const completed = st.ok + st.ko;

  return (
    <section className="stats grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1 rounded-xl border border-border bg-card px-2.5 py-1.5 min-[1200px]:grid-cols-[minmax(0,1fr)_auto_auto]">
      <ExamDeadline
        deadline={s.examDeadline}
        riskCount={examRisk}
        onChange={setExamDeadline}
        onReview={() => changeFilter('exam-risk')}
      />
      <div className="col-start-2 row-start-1 justify-self-end min-[1200px]:col-start-3">
        <MemoryOverviewDialog
          bank={bank}
          deadline={s.examDeadline}
        />
      </div>
      <div className="col-span-full flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs min-[1200px]:col-span-1 min-[1200px]:col-start-2 min-[1200px]:row-start-1 min-[1200px]:min-h-8 min-[1200px]:gap-3">
        <span className="font-semibold tabular-nums">
          {completed}/{n} đã học
        </span>
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <span className="text-ok">Đúng {st.ok}</span>
          <span className="text-bad">Sai {st.ko}</span>
          <span className="text-muted">Còn {st.left}</span>
        </div>
      </div>
      <div
        role="progressbar"
        aria-label="Tiến độ lượt học"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={n ? (completed / n) * 100 : 0}
        aria-valuetext={`${completed}/${n} đã học, đúng ${st.ok}, sai ${st.ko}, còn ${st.left}`}
        className="col-span-full flex h-1.5 w-full overflow-hidden rounded-full bg-secondary"
      >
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
      </div>
      {s.retry && (
        <Button
          className={buttonClass('default', 'col-span-full')}
          id="btn-retry-exit"
          onClick={exit}
        >
          Quay lại toàn bộ câu hỏi
        </Button>
      )}
    </section>
  );
}
