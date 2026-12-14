import type { ReactNode } from 'react';

import { formatQuestionStem, legacyHtml } from '#/catalog/question-format.ts';
import type { DisplayQuestion, ReviewStatus } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { L } from '#/core/utils.ts';
import { Badge } from '#/ui/components/badge.tsx';
import { Toggle } from '#/ui/components/toggle-group.tsx';

import { CopyQuestionButton } from './CopyQuestionButton';
import { ProtectedContent } from './ProtectedContent';
import { useReadingReady } from './QuestionFrame';
import { Rich } from './Rich';

export function QuestionCard({
  question: q,
  number,
  mode,
  selected = [],
  checked = false,
  showResult = false,
  status,
  memoryTag,
  headerAction,
  onSelect,
}: {
  question: DisplayQuestion;
  number: number;
  mode: 'learn' | 'exam' | 'review';
  selected?: string[];
  checked?: boolean;
  showResult?: boolean;
  status?: ReviewStatus;
  memoryTag?: ReactNode;
  headerAction?: ReactNode;
  onSelect?: (key: string) => void;
}) {
  const { t } = useUiTranslation();
  const multi = q.m > 1;
  const readingReady = useReadingReady();
  const locked = checked || mode === 'review' || !readingReady;
  const labels = {
    correct: t('question.correct'),
    incorrect: t('question.incorrect'),
    unanswered: t('question.unanswered'),
  };

  return (
    <>
      <div className="qhead mb-4 flex items-start justify-between gap-3 max-md:mb-2 max-md:items-center max-md:gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-[13px] font-semibold text-muted max-md:gap-1 3xl:text-sm">
          <Badge
            variant="secondary"
            className="qnum rounded-md text-sm font-semibold text-foreground group-data-[status=correct]/review:bg-ok-soft group-data-[status=correct]/review:text-ok group-data-[status=incorrect]/review:bg-bad-soft group-data-[status=incorrect]/review:text-bad group-data-[status=unanswered]/review:bg-gray-ui group-data-[status=unanswered]/review:text-gray-ink max-md:bg-primary-soft max-md:text-primary max-xs:px-1.5"
          >
            {t('common.questionNumber', { count: number })}
          </Badge>
          {'kind' in q && q.contentFormat === 'markdown' && (
            <Badge
              variant="outline"
              data-content-format="markdown"
            >
              Markdown
            </Badge>
          )}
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
          <span
            className={
              multi
                ? 'tag rounded-full bg-warn-soft px-2.5 py-1 text-warn max-xs:px-1.5'
                : undefined
            }
          >
            <span className="max-xs:sr-only">
              {multi ? t('question.selectCount', { count: q.m }) : t('question.one')}
            </span>
            <span
              aria-hidden="true"
              className="xs:hidden"
            >
              {t('question.selectShort', { count: q.m })}
            </span>
          </span>
          {mode !== 'exam' && memoryTag && <div className="max-md:basis-full">{memoryTag}</div>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {headerAction}
          {'kind' in q && (
            <CopyQuestionButton
              question={q}
              section="question"
            />
          )}
        </div>
      </div>
      <div className="qtext rich mb-4 min-w-0 text-base leading-relaxed font-medium [overflow-wrap:anywhere] max-md:mb-3 max-md:leading-[1.55] [&_.en]:border-t-0 [&_.en]:pt-0 [&_.en]:[font-weight:inherit] [&_.stem-ask]:mt-[1em] [&_.stem-ask]:mb-0 [&_.stem-ask]:font-bold [&_.stem-group]:mb-[1em] [&_.stem-item]:px-3.5 [&_.stem-item]:py-2.5 [&_.stem-item]:leading-[1.6] max-md:[&_.stem-item]:px-3 max-md:[&_.stem-item]:py-2 [&_.stem-item+.stem-item]:border-t [&_.stem-item+.stem-item]:border-line [&_.stem-item-label]:font-bold [&_.stem-items]:mt-[.65em] [&_.stem-items]:overflow-hidden [&_.stem-items]:rounded-xl [&_.stem-items]:border [&_.stem-items]:border-line [&_.stem-items]:bg-surface-alt [&_.stem-request-label]:mb-1 [&_.stem-request-label]:block [&_a]:text-primary [&_a]:underline [&_ol]:my-[.4em] [&_ol]:mb-[.8em] [&_ol]:list-decimal [&_ol]:pl-[1.4em] [&_p]:mb-[.75em] [&_p:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-auto [&_pre]:rounded-[10px] [&_pre]:bg-surface-alt [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:my-[.4em] [&_ul]:mb-[.8em] [&_ul]:list-disc [&_ul]:pl-[1.4em]">
        {'kind' in q ? (
          <>
            <ProtectedContent
              question={q}
              section="stem"
            />
            {q.translationLocale && (
              <ProtectedContent
                question={{ ...q, language: q.translationLocale }}
                section="stem"
                className="question-translation mt-3 border-l-2 border-primary/30 pl-3 text-sm font-normal text-muted 3xl:text-base [&:lang(ja)]:leading-[1.75] [&:lang(vi)]:italic"
              />
            )}
          </>
        ) : (
          <>
            <Rich
              html={formatQuestionStem(legacyHtml(q.q))}
              lang={q.translation ? 'en' : undefined}
            />
            {q.translation && (
              <Rich
                html={formatQuestionStem(legacyHtml(q.translation.q))}
                lang={q.translation.locale ?? 'vi'}
                className="question-translation mt-3 border-l-2 border-primary/30 pl-3 text-sm font-normal text-muted 3xl:text-base [&:lang(ja)]:leading-[1.75] [&:lang(vi)]:italic"
              />
            )}
          </>
        )}
      </div>
      {mode !== 'exam' && q.qualityFlags?.length ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {q.qualityFlags.includes('content') && (
            <span
              className="quality-tag content inline-flex max-w-full items-center rounded-full bg-warn-soft px-2.5 py-1 text-xs leading-normal font-bold text-warn"
              title={t('question.contentWarning')}
            >
              {t('question.contentFlag')}
            </span>
          )}
          {q.qualityFlags.includes('answer') && (
            <span
              className="quality-tag answer inline-flex max-w-full items-center rounded-full bg-bad-soft px-2.5 py-1 text-xs leading-normal font-bold text-bad"
              title={t('question.answerWarning')}
            >
              {t('question.answerFlag')}
            </span>
          )}
        </div>
      ) : null}
      <div className={'opts grid gap-2.5 ' + (multi ? 'multi' : '')}>
        {q.o.map((op, i) => {
          const correct = q.a?.includes(op.k) ?? false,
            chosen = selected.includes(op.k);
          const state = showResult
            ? correct
              ? 'right'
              : chosen
                ? 'wrong'
                : 'default'
            : chosen
              ? 'sel'
              : 'default';
          const cls =
            'opt group flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left text-base leading-relaxed transition-colors duration-150 data-disabled:cursor-default disabled:cursor-default enabled:cursor-pointer max-md:min-h-11 max-md:py-2.5 max-md:leading-normal ' +
            {
              right: 'right border-ok/60 bg-ok-soft',
              wrong: 'wrong border-bad/60 bg-bad-soft',
              sel: 'sel border-primary bg-primary-soft ring-1 ring-primary',
              default:
                'border-line bg-surface [&:not([data-disabled]):not(:disabled):hover]:border-primary/70 [&:not([data-disabled]):not(:disabled):hover]:bg-primary-soft/40 max-md:bg-workspace',
            }[state];

          return (
            <Toggle
              key={op.k}
              className={cls}
              data-opt={op.k}
              aria-label={'kind' in q ? L(i) : undefined}
              disabled={locked}
              pressed={chosen}
              nativeButton={!('kind' in q)}
              render={'kind' in q ? <div /> : undefined}
              onPressedChange={() => onSelect?.(op.k)}
            >
              <span
                className={
                  'mark grid size-8 shrink-0 place-items-center border text-[13px] font-semibold transition-colors max-md:size-7 ' +
                  (multi ? 'rounded-md' : 'rounded-lg') +
                  ' ' +
                  {
                    right: 'border-ok bg-ok text-ok-foreground',
                    wrong: 'border-bad bg-bad text-bad-foreground',
                    sel: 'border-primary bg-primary text-primary-foreground',
                    default:
                      'border-transparent bg-secondary text-muted max-md:bg-card max-md:text-primary',
                  }[state]
                }
              >
                {L(i)}
              </span>
              <div className="t rich min-w-0 flex-1 pt-0.5 [overflow-wrap:anywhere] [&_a]:text-primary [&_a]:underline [&_ol]:my-[.4em] [&_ol]:mb-[.8em] [&_ol]:list-decimal [&_ol]:pl-[1.4em] [&_p]:mb-[.75em] [&_p:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-auto [&_pre]:rounded-[10px] [&_pre]:bg-surface-alt [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:my-[.4em] [&_ul]:mb-[.8em] [&_ul]:list-disc [&_ul]:pl-[1.4em]">
                {'kind' in q ? (
                  <>
                    <ProtectedContent
                      question={q}
                      section="choice"
                      choiceKey={op.k}
                    />
                    {q.translationLocale && (
                      <ProtectedContent
                        question={{ ...q, language: q.translationLocale }}
                        section="choice"
                        choiceKey={op.k}
                        className="choice-translation mt-1 text-sm text-muted 3xl:text-base [&:lang(ja)]:leading-[1.75] [&:lang(vi)]:italic"
                      />
                    )}
                  </>
                ) : (
                  <>
                    <Rich
                      html={'h' in op ? legacyHtml(op.h) : ''}
                      lang={q.translation ? 'en' : undefined}
                    />
                    {q.translation && (
                      <Rich
                        html={legacyHtml(q.translation.choices[op.k])}
                        lang={q.translation.locale ?? 'vi'}
                        className="choice-translation mt-1 text-sm text-muted 3xl:text-base [&:lang(ja)]:leading-[1.75] [&:lang(vi)]:italic"
                      />
                    )}
                  </>
                )}
                {showResult && (chosen || correct) && (
                  <span className="choice-flags mt-2 flex flex-wrap gap-1.5">
                    {chosen && (
                      <span className="choice-flag chosen inline-flex rounded-md bg-primary-soft px-2 py-0.5 text-[11px] leading-normal font-bold text-primary">
                        {t('question.yourChoice')}
                      </span>
                    )}
                    {correct && (
                      <span className="choice-flag correct inline-flex rounded-md bg-ok-soft px-2 py-0.5 text-[11px] leading-normal font-bold text-ok">
                        {t('question.right')}
                      </span>
                    )}
                    {chosen && !correct && (
                      <span className="choice-flag incorrect inline-flex rounded-md bg-bad-soft px-2 py-0.5 text-[11px] leading-normal font-bold text-bad">
                        {t('question.wrong')}
                      </span>
                    )}
                  </span>
                )}
              </div>
            </Toggle>
          );
        })}
      </div>
    </>
  );
}

export { AnswerTip, Explanation } from './QuestionExplanation';

export { Feedback } from './QuestionFeedback';
