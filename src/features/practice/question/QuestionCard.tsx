import type { ReactNode } from 'react';
import React, { useLayoutEffect, useRef } from 'react';

import { formatQuestionStem, resolveChoiceReferences } from '#/catalog/question-format.ts';
import type { DisplayQuestion, RevealedQuestion, ReviewStatus } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { useExplanationLanguage } from '#/core/useLanguagePreference.ts';
import { L, same } from '#/core/utils.ts';
import { Badge } from '#/ui/components/badge.tsx';
import { Button } from '#/ui/components/button.tsx';
import { Toggle } from '#/ui/components/toggle-group.tsx';
import { LanguageSelect } from '#/ui/LanguageSelect.tsx';

import { CopyQuestionButton } from './CopyQuestionButton';
import { ProtectedContent } from './ProtectedContent';
import { useReadingReady } from './QuestionFrame';

// Only the curated question bank contains rich HTML. All application controls
// and labels are React elements; data is never used as executable event markup.
function Rich({ html, className, lang }: { html: string; className?: string; lang?: string }) {
  return (
    <div
      className={className}
      lang={lang}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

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
              html={formatQuestionStem(q.q)}
              lang={q.translation ? 'en' : undefined}
            />
            {q.translation && (
              <Rich
                html={formatQuestionStem(q.translation.q)}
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
                      html={'h' in op ? op.h : ''}
                      lang={q.translation ? 'en' : undefined}
                    />
                    {q.translation && (
                      <Rich
                        html={q.translation.choices[op.k]}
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

export function AnswerTip({ question: q }: { question: RevealedQuestion }) {
  const { t } = useUiTranslation();
  if ('kind' in q) {
    const tip = q.tipInfo;
    if (!tip) return null;
    return (
      <aside className="answer-tip mt-3.5 rounded-xl border border-line bg-surface p-3 text-sm leading-relaxed text-ink">
        <h5 className="mb-1 font-bold">
          {tip.caution ? t('question.caution') : t('question.tip')}
        </h5>
        <ProtectedContent
          question={q}
          section="tip"
        />
        {tip.contrast && (
          <>
            <b>{t('question.contrast')}</b>
            <ProtectedContent
              question={q}
              section="contrast"
            />
          </>
        )}
        {tip.cues && (
          <>
            <b>{t('question.cues')}</b>
            <ProtectedContent
              question={q}
              section="cues"
            />
          </>
        )}
      </aside>
    );
  }
  const tip = q.tip;
  if (!tip || typeof tip.text !== 'string') return null;
  const caution = tip.kind === 'caution';
  const cues = !caution && Array.isArray(tip.cues) ? tip.cues : [];

  return (
    <aside
      className={
        'answer-tip mt-3.5 rounded-[10px] border border-l-[3px] border-line bg-surface px-3.5 py-3 text-sm leading-[1.65] [overflow-wrap:anywhere] text-ink [&_code]:[overflow-wrap:anywhere] [&_code]:whitespace-normal [&_h5]:mb-1.5 [&_h5]:font-bold ' +
        (caution ? 'caution border-l-bad!' : 'border-l-accent!')
      }
    >
      <h5>{caution ? t('question.caution') : t('question.tip')}</h5>
      <p>{tip.text}</p>
      {!caution && tip.contrast && (
        <p className="tip-contrast mt-2 border-t border-dashed border-line pt-2">
          <b>{t('question.contrast')}</b> {tip.contrast}
        </p>
      )}
      {cues.length > 0 && (
        <div className="tip-keywords mt-2 text-[13px] text-muted">
          <b>{t('question.cues')}</b>{' '}
          {cues.map((cue, i) => (
            <React.Fragment key={i}>
              {i > 0 ? ' · ' : ''}
              <code>{cue.label || cue.phrase}</code>
            </React.Fragment>
          ))}
        </div>
      )}
    </aside>
  );
}

type ExplanationOptions = {
  switchLanguage?: boolean;
  loading?: boolean;
  error?: Error;
  retry?: () => void;
};

function ExplanationLanguageSelect() {
  const [, preference, setPreference] = useExplanationLanguage();

  return (
    <LanguageSelect
      id="explanation-language-select"
      kind="explanation"
      language={preference}
      onChange={setPreference}
      compact
    />
  );
}

export function Explanation({
  question: q,
  switchLanguage = false,
  loading = false,
  error,
  retry,
}: { question: RevealedQuestion } & ExplanationOptions) {
  const { t } = useUiTranslation();
  const explanation = 'kind' in q ? q.hasExplanation : q.e?.trim();
  const resolved =
    typeof explanation === 'string' && explanation
      ? resolveChoiceReferences(explanation, q.o)
      : null;
  const region = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const lastSize = useRef<{ id: string; height: number } | null>(null);

  // Preserve document geometry through loading, including when the final
  // translation is much shorter. Release only height that cannot clamp scrolling.
  useLayoutEffect(() => {
    const element = region.current;
    const body = content.current;
    if (!element || !body) return;
    const previous = lastSize.current;
    if (previous?.id !== q.id) element.style.minHeight = '';
    if (loading || error) {
      element.style.minHeight = previous?.id === q.id ? previous.height + 'px' : '';

      return;
    }

    function measure() {
      if (!element || !body) return;
      if (body.querySelector('[data-surface-status="loading"]')) return;
      const viewport = document.scrollingElement;
      const natural = Math.ceil(body.getBoundingClientRect().height);
      const slack = viewport
        ? Math.max(0, viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop)
        : 0;
      const needed = Math.ceil(element.getBoundingClientRect().height - slack);
      // Reserve the measured height before React removes the previous locale.
      // Firefox can clamp the scroll offset during the intermediate layout.
      const height = Math.max(natural, needed);
      element.style.minHeight = height + 'px';
      lastSize.current = { id: q.id, height };
    }

    function release() {
      if (element?.style.minHeight) measure();
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    const surfaces = new MutationObserver(measure);
    surfaces.observe(body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-surface-status'],
    });
    window.addEventListener('scroll', release, { passive: true });
    window.addEventListener('resize', release);

    return () => {
      observer.disconnect();
      surfaces.disconnect();
      window.removeEventListener('scroll', release);
      window.removeEventListener('resize', release);
    };
  }, [q.id, loading, error]);

  return (
    <div
      ref={region}
      className="flow-root [overflow-anchor:none]"
      aria-busy={loading}
    >
      <div
        ref={content}
        className="flow-root"
      >
        <div className="why rich min-w-0 text-sm leading-relaxed [overflow-wrap:anywhere] text-ink max-md:text-base 3xl:text-base [&_a]:text-primary [&_a]:underline [&_ol]:my-[.4em] [&_ol]:mb-[.8em] [&_ol]:list-decimal [&_ol]:pl-[1.4em] [&_p]:mb-[.75em] [&_p:last-child]:mb-0 [&_pre]:max-w-full [&_pre]:overflow-auto [&_pre]:rounded-[10px] [&_pre]:bg-surface-alt [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:my-[.4em] [&_ul]:mb-[.8em] [&_ul]:list-disc [&_ul]:pl-[1.4em]">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <b>{t('question.explanation')}</b>
            <div className="flex items-center gap-1">
              {switchLanguage && <ExplanationLanguageSelect />}
              {'kind' in q && q.hasExplanation && !loading && !error && (
                <CopyQuestionButton
                  question={q}
                  section="explanation"
                />
              )}
            </div>
          </div>
          {loading ? (
            <p role="status">{t('loading.explanation')}</p>
          ) : error ? (
            <div role="alert">
              <p>{t('loading.explanationError')}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={retry}
              >
                {t('common.retry')}
              </Button>
            </div>
          ) : 'kind' in q && q.hasExplanation ? (
            <ProtectedContent
              question={q}
              section="explanation"
            />
          ) : resolved !== null ? (
            <Rich html={resolved} />
          ) : explanation ? (
            <p role="status">{t('question.invalidExplanation')}</p>
          ) : (
            <p
              className="rounded-md bg-surface-alt px-3 py-2 text-muted"
              data-explanation-empty="true"
              role="status"
            >
              {t('missingExplanation')}
            </p>
          )}
        </div>
        {!loading && !error && <AnswerTip question={q} />}
      </div>
    </div>
  );
}

export function Feedback({
  question: q,
  selected,
  reveal = false,
  explanationOptions,
}: {
  question: RevealedQuestion;
  selected: string[];
  reveal?: boolean;
  explanationOptions?: ExplanationOptions;
}) {
  const { t } = useUiTranslation();
  const ok = same(selected, q.a),
    none = !selected.length && reveal;
  const letters = q.a
    .map((k) => L(q.o.findIndex((o) => o.k === k)))
    .sort()
    .join(', ');

  return (
    <div
      className={
        'feedback mt-5 rounded-[14px] border px-4 py-4 [&_h4]:mb-1.5 [&_h4]:text-[15px] [&_h4]:font-bold ' +
        (none
          ? 'info border-primary/40 bg-card [&_h4]:text-primary'
          : ok
            ? 'ok border-ok/40 bg-card [&_h4]:text-ok'
            : 'ko border-bad/40 bg-card [&_h4]:text-bad')
      }
    >
      <h4>
        {none ? t('question.reveal') : ok ? t('question.correctBang') : t('question.incorrect')}
      </h4>
      <div className="ans mb-2 text-sm">
        {t('question.rightColon')} <b>{letters}</b>
      </div>
      <Explanation
        question={q}
        {...explanationOptions}
      />
    </div>
  );
}
