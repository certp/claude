import type { CSSProperties } from 'react';
import React, { useEffect, useRef, useState } from 'react';

import type {
  Certificate,
  ReadableQuestionBank,
  ExamResultSession,
  ExamReport,
  ReviewFilter,
  DomainScore,
  QuestionGrades,
} from '../catalog/types';
import { useQuestionGrades } from '../catalog/useQuestionReader';
import { fmtTime } from '../core/utils.ts';
import { buttonClass, practiceLayoutClass, practiceMainClass } from '../ui/classes';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { Icon } from '../ui/Icon';
import { QuestionMap } from '../ui/PracticeLayout';
import { exSel } from './exam-session.ts';
import { ExamReview } from './ExamReview';
import { examReviewStatus, examReviewIds } from './review.ts';
import { scoreExam, weakestDomains, displayScorePercent, passMark } from './scoring.ts';

function DomainScores({ report }: { report: ExamReport }) {
  const weak: DomainScore[] = weakestDomains(report);

  return (
    <Card
      className="panel domain-scoreboard flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5 [&_.sub]:text-[13px] [&_h3]:text-[19px]"
      aria-labelledby="domain-score-heading"
    >
      <div>
        <h3 id="domain-score-heading">Kết quả theo từng domain</h3>
        <p className="sub text-sm text-muted">Tỷ lệ đúng theo domain trong lượt thi này.</p>
      </div>
      <div className="domain-scores grid grid-cols-[repeat(auto-fit,minmax(min(100%,285px),1fr))] gap-3">
        {report.domains
          .filter((d) => d.total > 0)
          .map((d) => (
            <div
              className="domain-score flex min-w-0 flex-col gap-2 rounded-lg border border-line p-3 [&_small]:text-xs [&_small]:text-muted"
              key={d.id}
            >
              <div className="domain-heading flex items-start justify-between gap-3 [&_b]:text-sm">
                <b>
                  D{d.id.slice(1)} · {d.vi}
                </b>
                <span className="domain-count text-[13px] font-bold whitespace-nowrap">
                  {d.correct}/{d.total} · {displayScorePercent(d.accuracy ?? 0)}%
                </span>
              </div>
              <div
                className="domain-track h-[7px] overflow-hidden rounded-full bg-gray-ui"
                role="progressbar"
                aria-label={`D${d.id.slice(1)}: ${d.vi}`}
                aria-valuenow={Math.round(d.accuracy ?? 0)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={
                    'domain-fill h-full rounded-full ' +
                    ((d.accuracy ?? 0) >= 80 ? 'bg-ok' : 'bg-warn')
                  }
                  style={{ width: (d.accuracy ?? 0) + '%' }}
                />
              </div>
              <small>
                Trọng số: {d.weight}% · Sai {d.incorrect - d.unanswered} · Bỏ trống {d.unanswered}
              </small>
            </div>
          ))}
      </div>
      {report.unclassified > 0 && (
        <p className="sub text-sm text-muted">
          {report.unclassified} câu từ lượt thi đã lưu chưa được ánh xạ vào domain chính thức.
        </p>
      )}
      <div className="domain-priorities border-t border-line pt-4 [&_li]:my-1.5 [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:pl-[22px] [&_p]:mt-2 [&_p]:text-muted">
        <h3>Ưu tiên ôn thêm</h3>
        {weak.length ? (
          <ol>
            {weak.map((d) => (
              <li key={d.id}>
                <b>
                  D{d.id.slice(1)} · {d.vi}
                </b>
                : {d.correct}/{d.total} câu đúng ({displayScorePercent(d.accuracy ?? 0)}%)
              </li>
            ))}
          </ol>
        ) : (
          <p>Không có domain nào dưới mục tiêu luyện tập 80% trong các câu đã làm.</p>
        )}
        <p className="sub text-sm text-muted">
          Các domain được sắp xếp theo tỷ lệ đúng thấp nhất; kết quả ít câu chỉ mang tính tham khảo.
          Hãy luyện thêm trước khi đánh giá tiến bộ.
        </p>
      </div>
    </Card>
  );
}

type ResultProps = {
  cert: Certificate;
  bank: ReadableQuestionBank;
  session: ExamResultSession;
  onRetry: () => void;
  onRetake: () => void;
};

export function ExamResult(props: ResultProps) {
  const grades = useQuestionGrades(
    props.bank,
    Object.fromEntries(props.session.ids.map((id) => [id, props.session.ans[id] || []])),
  );
  if (!grades) return <p role="status">Đang chấm điểm…</p>;

  return (
    <ExamResultContent
      {...props}
      grades={grades}
    />
  );
}

export function ExamResultContent({
  cert: c,
  bank,
  session: s,
  onRetry,
  onRetake,
  grades,
}: ResultProps & { grades: QuestionGrades }) {
  const report: ExamReport = scoreExam(bank, s.ids, s.ans, grades);
  const { total: n, correct, unanswered: un } = report,
    practice = !!s.practice;
  const passed = practice ? correct === n : report.targetReached;
  const wrongIds = s.ids.filter((id) => !grades[id]);
  const [review, setReview] = useState<{ filter: ReviewFilter; id?: string } | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const reviewSection = useRef<HTMLElement>(null);

  function openReview(filter: ReviewFilter, id?: string) {
    const ids: string[] = examReviewIds(s.ids, s.ans, filter, grades);
    setReview({ filter, id: id && ids.includes(id) ? id : ids[0] });
    setMapOpen(false);
  }

  useEffect(() => {
    if (review) reviewSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [review]);
  const items = s.ids.map((id) => {
    const status = examReviewStatus(exSel(s, id), grades[id]);

    return {
      id,
      m: bank.byId[id].m,
      cls: status === 'unanswered' ? '' : status === 'correct' ? 'done' : 'bad',
    };
  });
  const R = 76,
    C = 2 * Math.PI * R,
    col = passed ? 'var(--ok)' : 'var(--bad)';

  return (
    <div
      className={practiceLayoutClass}
      style={{ '--accent': c.accent } as CSSProperties}
    >
      <QuestionMap
        items={items}
        current={review?.id ? s.ids.indexOf(review.id) : -1}
        title="Kết quả từng câu"
        mode="result"
        onGo={(i) => openReview('all', s.ids[i])}
        open={mapOpen}
        setOpen={setMapOpen}
      />
      <main className={practiceMainClass}>
        <div
          id="exam-result-summary"
          className="grid min-w-0 items-start gap-4 2xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
        >
          <Card className="panel result grid grid-cols-[auto_1fr] items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm max-[900px]:grid-cols-1 max-[900px]:justify-items-center max-[900px]:text-center max-[760px]:p-[18px] sm:p-5 2xl:grid-cols-1 2xl:justify-items-center max-[760px]:[&_.actions]:justify-center [&_.sub]:mb-4 max-[760px]:[&>div]:max-w-full max-[760px]:[&>div]:min-w-0">
            <div className="relative size-32 sm:size-[152px] [&_svg]:size-full [&_svg]:-rotate-90">
              <svg
                width="176"
                height="176"
                viewBox="0 0 176 176"
              >
                <circle
                  cx="88"
                  cy="88"
                  r={R}
                  fill="none"
                  stroke="var(--gray)"
                  strokeWidth="14"
                />
                <circle
                  cx="88"
                  cy="88"
                  r={R}
                  fill="none"
                  stroke={col}
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - report.accuracy / 100)}
                />
              </svg>
              <div className="c absolute inset-0 grid place-content-center text-center [&_b]:text-[28px] [&_b]:leading-none [&_span]:text-[13px] [&_span]:text-muted">
                <b>
                  {correct}/{n}
                </b>
                <span>{displayScorePercent(report.accuracy)}% đúng</span>
              </div>
            </div>
            <div>
              <div
                className={
                  'verdict mb-2 inline-block rounded-lg px-3 py-1.5 text-base font-bold tracking-tight sm:text-lg ' +
                  (passed ? 'pass bg-ok-soft text-ok' : 'fail bg-bad-soft text-bad')
                }
              >
                {practice
                  ? passed
                    ? 'Đã làm đúng tất cả'
                    : 'Tiếp tục ôn tập'
                  : passed
                    ? 'Đạt mục tiêu luyện tập'
                    : 'Chưa đạt mục tiêu luyện tập'}
              </div>
              <p className="sub text-sm text-muted">
                {practice
                  ? `Lượt ôn lại câu sai: ${correct}/${n} câu đúng, không dùng để kết luận đạt hay trượt.`
                  : passed
                    ? `Bạn đạt mục tiêu của ứng dụng: ${correct}/${n} câu đúng (tối thiểu ${passMark(n)}/${n}).`
                    : `Bạn đúng ${correct}/${n} câu, còn thiếu ${passMark(n) - correct} câu để đạt mục tiêu luyện tập ${passMark(n)}/${n}.`}
              </p>
              <div className="kpis my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: 'Đúng', value: correct, color: 'text-ok' },
                  { label: 'Sai', value: n - correct - un, color: 'text-bad' },
                  { label: 'Bỏ trống', value: un, color: 'text-muted-foreground' },
                  { label: 'Thời gian', value: fmtTime((s.end - s.start) / 1000), color: '' },
                ].map(({ label, value, color }) => (
                  <div
                    key={label}
                    className="kpi min-w-0 rounded-lg border border-border bg-surface-alt p-2.5 text-center"
                  >
                    <p className={'text-lg font-semibold tabular-nums ' + color}>{value}</p>
                    <p className="text-xs text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
              <div className="actions grid grid-cols-1 gap-2 empty:hidden sm:grid-cols-2 [&>button:disabled]:border-muted [&>button:disabled]:bg-secondary [&>button:disabled]:text-gray-ink [&>button:disabled]:opacity-100">
                <Button
                  className={buttonClass(wrongIds.length ? 'default' : 'primary')}
                  id="btn-review-all"
                  aria-expanded={!!review}
                  aria-controls="exam-review"
                  onClick={() => (review ? setReview(null) : openReview('all'))}
                >
                  <Icon name="list" />
                  <span>{review ? 'Ẩn xem lại' : `Xem lại bài thi (${n})`}</span>
                </Button>
                <Button
                  className={buttonClass('primary')}
                  id="btn-wrong"
                  disabled={!wrongIds.length}
                  onClick={() => openReview('missed')}
                >
                  <Icon name="list" />
                  <span>Xem câu chưa đúng ({wrongIds.length})</span>
                </Button>
                <Button
                  className={buttonClass()}
                  id="btn-retrywrong"
                  disabled={!wrongIds.length}
                  onClick={onRetry}
                >
                  <Icon name="reset" />
                  <span>Làm lại câu chưa đúng</span>
                </Button>
                <Button
                  className={buttonClass()}
                  id="btn-retake"
                  onClick={onRetake}
                >
                  <Icon name="reset" />
                  Thi lại
                </Button>
              </div>
              <details className="mt-3 text-left text-xs leading-relaxed text-muted-foreground">
                <summary className="cursor-pointer font-medium">Cách chấm điểm</summary>
                <p className="mt-1.5">
                  Ngưỡng 80% là mục tiêu luyện tập riêng của ứng dụng, không phải chuẩn đạt kỳ thi
                  Claude. Anthropic sử dụng scaled score với ngưỡng 720 và không công bố công thức
                  quy đổi từ tỷ lệ đúng. Câu nhiều đáp án phải chọn đúng toàn bộ mới được tính đúng.
                  Câu bỏ trống được tính là sai khi chấm điểm.
                </p>
              </details>
            </div>
          </Card>
          <DomainScores report={report} />
        </div>
        <ExamReview
          cert={c}
          bank={bank}
          grades={grades}
          session={s}
          report={report}
          filter={review?.filter}
          activeId={review?.id}
          onReview={openReview}
          sectionRef={reviewSection}
        />
      </main>
    </div>
  );
}
