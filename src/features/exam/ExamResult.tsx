import type { CSSProperties } from 'react';
import React, { useState } from 'react';

import type {
  Certificate,
  ReadableQuestionBank,
  ExamResultSession,
  ExamReport,
  ReviewFilter,
  QuestionGrades,
} from '#/catalog/types.ts';
import { useQuestionGrades } from '#/catalog/useQuestionReader.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { fmtTime } from '#/core/utils.ts';
import { practiceLayoutClass, practiceMainClass } from '#/practice/classes.ts';
import { QuestionMap } from '#/practice/PracticeLayout.tsx';
import { changeReadingView } from '#/practice/question/reading-transition.ts';
import { Button } from '#/ui/components/button.tsx';
import { Card } from '#/ui/components/card.tsx';
import { Icon } from '#/ui/Icon.tsx';

import { DomainScores } from './DomainScores';
import { exSel } from './exam-session.ts';
import { ExamReview, type ReviewSelection } from './ExamReview';
import { examReviewStatus, examReviewIds } from './review.ts';
import { scoreExam, displayScorePercent, passMark } from './scoring.ts';

type ResultProps = {
  cert: Certificate;
  bank: ReadableQuestionBank;
  session: ExamResultSession;
  onRetry: () => void;
  pending?: boolean;
  onRetake: () => void;
};

export function ExamResult(props: ResultProps) {
  const { t } = useUiTranslation();
  const grades = useQuestionGrades(
    props.bank,
    Object.fromEntries(props.session.ids.map((id) => [id, props.session.ans[id] || []])),
  );
  if (!grades) return <p role="status">{t('exam.grading')}</p>;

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
  pending = false,
  onRetake,
  grades,
}: ResultProps & { grades: QuestionGrades }) {
  const { t } = useUiTranslation();
  const report: ExamReport = scoreExam(bank, s.ids, s.ans, grades);
  const { total: n, correct, unanswered: un } = report,
    practice = !!s.practice;
  const passed = practice ? correct === n : report.targetReached;
  const wrongIds = s.ids.filter((id) => !grades[id]);
  const [review, setReview] = useState<ReviewSelection | null>(null);
  const [mapOpen, setMapOpen] = useState(false);

  function openReview(filter: ReviewFilter, id?: string) {
    const ids: string[] = examReviewIds(s.ids, s.ans, filter, grades);
    changeReadingView(() => {
      setReview({ filter, id: id && ids.includes(id) ? id : ids[0] });
      setMapOpen(false);
    });
  }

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
        title={t('exam.questionResults')}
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
          <Card className="panel result grid grid-cols-[auto_1fr] items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm max-lg:grid-cols-1 max-lg:justify-items-center max-lg:text-center max-md:p-4 sm:p-5 2xl:grid-cols-1 2xl:justify-items-center max-md:[&_.actions]:justify-center [&_.sub]:mb-4 max-md:[&>div]:max-w-full max-md:[&>div]:min-w-0">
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
                <span>
                  {t('exam.percentCorrect', { percent: displayScorePercent(report.accuracy) })}
                </span>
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
                    ? t('exam.allCorrect')
                    : t('exam.continueStudy')
                  : passed
                    ? t('exam.targetMet')
                    : t('exam.targetMissed')}
              </div>
              <p className="sub text-sm text-muted">
                {practice
                  ? t('exam.retrySummary', { correct, total: n })
                  : passed
                    ? t('exam.passSummary', { correct, total: n, pass: passMark(n) })
                    : t('exam.failSummary', {
                        correct,
                        total: n,
                        remaining: passMark(n) - correct,
                        pass: passMark(n),
                      })}
              </p>
              <div className="kpis my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: t('common.correct'), value: correct, color: 'text-ok' },
                  { label: t('common.incorrect'), value: n - correct - un, color: 'text-bad' },
                  { label: t('exam.blank'), value: un, color: 'text-muted-foreground' },
                  { label: t('exam.time'), value: fmtTime((s.end - s.start) / 1000), color: '' },
                ].map(({ label, value, color }) => (
                  <div
                    key={label}
                    className="kpi min-w-0 rounded-lg bg-secondary p-2.5 text-center"
                  >
                    <p className={'text-lg font-semibold tabular-nums ' + color}>{value}</p>
                    <p className="text-xs text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
              <div className="actions grid grid-cols-1 gap-2 empty:hidden sm:grid-cols-2">
                <Button
                  variant={wrongIds.length ? 'outline' : 'default'}
                  id="btn-review-all"
                  aria-expanded={!!review}
                  aria-controls="exam-review"
                  onClick={() => (review ? setReview(null) : openReview('all'))}
                >
                  <Icon name="list" />
                  <span>{review ? t('exam.hideReview') : t('exam.reviewCount', { count: n })}</span>
                </Button>
                <Button
                  variant="default"
                  id="btn-wrong"
                  disabled={!wrongIds.length}
                  onClick={() => openReview('missed')}
                >
                  <Icon name="list" />
                  <span>{t('exam.reviewWrongCount', { count: wrongIds.length })}</span>
                </Button>
                <Button
                  variant="outline"
                  id="btn-retrywrong"
                  disabled={!wrongIds.length || pending}
                  onClick={onRetry}
                >
                  <Icon name="reset" />
                  <span>{t('exam.retryWrong')}</span>
                </Button>
                <Button
                  variant="outline"
                  id="btn-retake"
                  onClick={onRetake}
                >
                  <Icon name="reset" />
                  {t('exam.retake')}
                </Button>
              </div>
              <details className="mt-3 text-left text-xs leading-relaxed text-muted-foreground">
                <summary className="cursor-pointer font-medium">{t('exam.scoring')}</summary>
                <p className="mt-1.5">{t('exam.scoringDisclaimer')}</p>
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
          selection={review}
          onReview={openReview}
        />
      </main>
    </div>
  );
}
