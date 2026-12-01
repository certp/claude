import type { CSSProperties } from 'react';
import React, { useState } from 'react';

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
import { useUiTranslation } from '../core/i18n';
import { fmtTime } from '../core/utils.ts';
import { practiceLayoutClass, practiceMainClass } from '../ui/classes';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { Icon } from '../ui/Icon';
import { QuestionMap } from '../ui/PracticeLayout';
import { exSel } from './exam-session.ts';
import { ExamReview, type ReviewSelection } from './ExamReview';
import { examReviewStatus, examReviewIds } from './review.ts';
import { scoreExam, weakestDomains, displayScorePercent, passMark } from './scoring.ts';

function DomainScores({ report }: { report: ExamReport }) {
  const { t, i18n } = useUiTranslation();
  const weak: DomainScore[] = weakestDomains(report);

  return (
    <Card
      className="panel domain-scoreboard flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5 [&_.sub]:text-[13px] [&_h3]:text-[19px]"
      aria-labelledby="domain-score-heading"
    >
      <div>
        <h3 id="domain-score-heading">{t('exam.domainResults')}</h3>
        <p className="sub text-sm text-muted">{t('exam.domainAccuracy')}</p>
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
                  D{d.id.slice(1)} · {i18n.language === 'vi' ? d.vi : d.en}
                </b>
                <span className="domain-count text-[13px] font-bold whitespace-nowrap">
                  {d.correct}/{d.total} · {displayScorePercent(d.accuracy ?? 0)}%
                </span>
              </div>
              <div
                className="domain-track h-[7px] overflow-hidden rounded-full bg-gray-ui"
                role="progressbar"
                aria-label={`D${d.id.slice(1)}: ${i18n.language === 'vi' ? d.vi : d.en}`}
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
                {t('exam.domainDetail', {
                  weight: d.weight,
                  incorrect: d.incorrect - d.unanswered,
                  unanswered: d.unanswered,
                })}
              </small>
            </div>
          ))}
      </div>
      {report.unclassified > 0 && (
        <p className="sub text-sm text-muted">
          {t('exam.unclassified', { count: report.unclassified })}
        </p>
      )}
      <div className="domain-priorities border-t border-line pt-4 [&_li]:my-1.5 [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mt-2 [&_p]:text-muted">
        <h3>{t('exam.prioritize')}</h3>
        {weak.length ? (
          <ol>
            {weak.map((d) => (
              <li key={d.id}>
                <b>
                  D{d.id.slice(1)} · {i18n.language === 'vi' ? d.vi : d.en}
                </b>
                :{' '}
                {t('exam.domainCorrect', {
                  correct: d.correct,
                  total: d.total,
                  percent: displayScorePercent(d.accuracy ?? 0),
                })}
              </li>
            ))}
          </ol>
        ) : (
          <p>{t('exam.noWeak')}</p>
        )}
        <p className="sub text-sm text-muted">{t('exam.domainCaution')}</p>
      </div>
    </Card>
  );
}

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
    setReview({ filter, id: id && ids.includes(id) ? id : ids[0] });
    setMapOpen(false);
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
          <Card className="panel result grid grid-cols-[auto_1fr] items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm max-[900px]:grid-cols-1 max-[900px]:justify-items-center max-[900px]:text-center max-[760px]:p-4 sm:p-5 2xl:grid-cols-1 2xl:justify-items-center max-[760px]:[&_.actions]:justify-center [&_.sub]:mb-4 max-[760px]:[&>div]:max-w-full max-[760px]:[&>div]:min-w-0">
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
                    className="kpi min-w-0 rounded-lg border border-border bg-surface-alt p-2.5 text-center"
                  >
                    <p className={'text-lg font-semibold tabular-nums ' + color}>{value}</p>
                    <p className="text-xs text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
              <div className="actions grid grid-cols-1 gap-2 empty:hidden sm:grid-cols-2 [&>button:disabled]:border-muted [&>button:disabled]:bg-secondary [&>button:disabled]:text-gray-ink [&>button:disabled]:opacity-100">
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
