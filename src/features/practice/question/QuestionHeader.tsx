import type { ReactNode } from 'react';

import type { DisplayQuestion, ReviewStatus } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';

export function QuestionHeader({
  question: q,
  number,
  mode,
  status,
  memoryTag,
  headerAction,
}: {
  question: DisplayQuestion;
  number: number;
  mode: 'learn' | 'exam' | 'review';
  status?: ReviewStatus;
  memoryTag?: ReactNode;
  headerAction?: ReactNode;
}) {
  const { t } = useUiTranslation();
  const multi = q.m > 1;
  const labels = {
    correct: t('question.correct'),
    incorrect: t('question.incorrect'),
    unanswered: t('question.unanswered'),
  };

  return (
    <div className="qhead mb-3 flex items-center justify-between gap-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-[13px] font-semibold text-muted max-[760px]:gap-1.5 min-[1800px]:text-sm">
        <span className="qnum rounded-md bg-primary px-3 py-1 text-[13px] font-semibold text-primary-foreground group-data-[status=correct]/review:bg-ok-soft group-data-[status=correct]/review:text-ok group-data-[status=incorrect]/review:bg-bad-soft group-data-[status=incorrect]/review:text-bad group-data-[status=unanswered]/review:bg-gray-ui group-data-[status=unanswered]/review:text-gray-ink">
          {t('common.questionNumber', { count: number })}
        </span>
        {mode === 'review' && status && (
          <span
            className={
              'tag review-result rounded-full px-2.5 py-1 font-bold ' +
              (status === 'correct'
                ? 'correct bg-ok-soft text-ok'
                : status === 'incorrect'
                  ? 'incorrect bg-bad-soft text-bad'
                  : 'unanswered bg-surface-alt text-muted')
            }
          >
            {labels[status]}
          </span>
        )}
        {multi ? (
          <span className="tag rounded-full bg-warn-soft px-2.5 py-1 text-warn">
            {t('question.selectCount', { count: q.m })}
          </span>
        ) : (
          <span>{t('question.one')}</span>
        )}
        {mode !== 'exam' && q.qualityFlags?.includes('content') && (
          <span
            className="quality-tag content inline-flex max-w-full items-center rounded-full bg-warn-soft px-2.5 py-1 text-xs leading-normal font-bold text-warn"
            title={t('question.contentWarning')}
          >
            {t('question.contentFlag')}
          </span>
        )}
        {mode !== 'exam' && q.qualityFlags?.includes('answer') && (
          <span
            className="quality-tag answer inline-flex max-w-full items-center rounded-full bg-bad-soft px-2.5 py-1 text-xs leading-normal font-bold text-bad"
            title={t('question.answerWarning')}
          >
            {t('question.answerFlag')}
          </span>
        )}
        {mode !== 'exam' && memoryTag}
      </div>
      {headerAction}
    </div>
  );
}
