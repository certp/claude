import type { DomainScore, ExamReport } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { Card } from '#/ui/components/card.tsx';

import { weakestDomains, displayScorePercent } from './scoring.ts';

export function DomainScores({ report }: { report: ExamReport }) {
  const { t } = useUiTranslation();
  const weak: DomainScore[] = weakestDomains(report);

  return (
    <Card
      className="panel domain-scoreboard flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:p-5 [&_.sub]:text-[13px] [&_h3]:text-[19px]"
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
              className="domain-score flex min-w-0 flex-col gap-2 rounded-lg bg-secondary/50 p-3 [&_small]:text-xs [&_small]:text-muted"
              key={d.id}
            >
              <div className="domain-heading flex items-start justify-between gap-3 [&_b]:text-sm">
                <b>
                  D{d.id.slice(1)} · {t(d.labelKey)}
                </b>
                <span className="domain-count text-[13px] font-bold whitespace-nowrap">
                  {d.correct}/{d.total} · {displayScorePercent(d.accuracy ?? 0)}%
                </span>
              </div>
              <div
                className="domain-track h-[7px] overflow-hidden rounded-full bg-gray-ui"
                role="progressbar"
                aria-label={`D${d.id.slice(1)}: ${t(d.labelKey)}`}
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
                  D{d.id.slice(1)} · {t(d.labelKey)}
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
