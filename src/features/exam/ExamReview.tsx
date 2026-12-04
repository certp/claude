import type { ReactNode, RefObject } from 'react';
import React, { useLayoutEffect, useRef } from 'react';

import { hasSolution, requireGrade } from '#/catalog/question-reader.ts';
import type {
  Certificate,
  ReadableQuestionBank,
  RevealedQuestion,
  ExamResultSession,
  ExamReport,
  ReviewFilter,
  ReviewStatus,
  QuestionGrades,
} from '#/catalog/types.ts';
import { useQuestionReader } from '#/catalog/useQuestionReader.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { displayedQuestion } from '#/core/question-session.ts';
import { useExplanationLanguage, useStudyQuestionLanguage } from '#/core/useLanguagePreference.ts';
import { MemoryTag } from '#/memory/MemoryTag.tsx';
import { LanguageSelect } from '#/practice/question/LanguageSelect.tsx';
import { QuestionCard, Explanation } from '#/practice/question/QuestionCard.tsx';
import { QuestionFrame } from '#/practice/question/QuestionFrame.tsx';
import { QuestionLoadError } from '#/practice/question/QuestionLoadError.tsx';
import { useReadingTransitionPending } from '#/practice/question/reading-transition.ts';
import { Button } from '#/ui/components/button.tsx';
import { Icon } from '#/ui/Icon.tsx';

import { exSel } from './exam-session.ts';
import { examReviewStatus, examReviewIds, answerLetters } from './review.ts';

export type ReviewSelection = { filter: ReviewFilter; id?: string };

type ReviewProps = {
  cert: Certificate;
  bank: ReadableQuestionBank;
  grades: QuestionGrades;
  session: ExamResultSession;
  report: Pick<ExamReport, 'total' | 'correct' | 'unanswered'>;
  filter?: ReviewFilter | null;
  activeId?: string;
  onReview: (filter: ReviewFilter, id?: string) => void;
  sectionRef?: RefObject<HTMLElement | null>;
  questionRef?: RefObject<HTMLElement | null>;
  memoryTagFor?: (id: string) => ReactNode;
};

export function ExamReview({
  selection,
  ...props
}: Omit<ReviewProps, 'filter' | 'activeId' | 'sectionRef' | 'questionRef'> & {
  selection: ReviewSelection | null;
}) {
  const { bank, session, grades } = props;
  const [language, setLanguage] = useStudyQuestionLanguage();
  const [explanationLanguage] = useExplanationLanguage();
  const { filter, id: activeId } = selection ?? {};
  const sectionRef = useRef<HTMLElement>(null);
  const questionRef = useRef<HTMLElement>(null);
  const lastScrolledSelection = useRef<ReviewSelection | null>(null);
  const reviewedIds = filter ? examReviewIds(session.ids, session.ans, filter, grades) : [];
  const id = activeId && reviewedIds.includes(activeId) ? activeId : reviewedIds[0];
  const {
    question: rawQuestion,
    error,
    solutionLoading,
    questionLoading,
    translationError,
    retry,
  } = useQuestionReader(bank, id, true, language, explanationLanguage);
  if (rawQuestion && !hasSolution(rawQuestion)) throw new Error('Question solution is missing');
  const question = rawQuestion ? displayedQuestion(rawQuestion, session) : null;
  const ready = !id || rawQuestion?.id === id;
  const transitioning = useReadingTransitionPending();

  // Only an explicit review selection may request automatic scrolling. If the
  // reader interacts while its surfaces are pending, do not steal their position.
  useLayoutEffect(() => {
    if (!selection) {
      lastScrolledSelection.current = null;
      return;
    }

    function cancelScroll() {
      lastScrolledSelection.current = selection;
    }

    const events = ['pointerdown', 'wheel', 'touchstart', 'keydown'] as const;
    for (const event of events)
      document.addEventListener(event, cancelScroll, { capture: true, passive: true });

    return () => {
      for (const event of events) document.removeEventListener(event, cancelScroll, true);
    };
  }, [selection]);

  // Metadata can arrive before protected surfaces paint. Wait for a settled
  // frame and the native transition, then consume this selection exactly once.
  useLayoutEffect(() => {
    if (!selection || !ready || transitioning || lastScrolledSelection.current === selection)
      return;
    const target = questionRef.current ?? sectionRef.current;
    if (!target) return;

    function scrollWhenReady() {
      if (
        !target ||
        lastScrolledSelection.current === selection ||
        target.dataset.readingStatus === 'loading'
      )
        return;
      lastScrolledSelection.current = selection;
      observer.disconnect();
      target.scrollIntoView({ behavior: 'instant', block: 'start', inline: 'nearest' });
    }

    const observer = new MutationObserver(scrollWhenReady);

    observer.observe(target, { attributes: true, attributeFilter: ['data-reading-status'] });
    scrollWhenReady();

    return () => observer.disconnect();
  }, [selection, ready, transitioning]);

  return (
    <ExamReviewContent
      {...props}
      filter={filter}
      headerAction={
        <LanguageSelect
          id="question-language-select"
          kind="study"
          language={language}
          onChange={setLanguage}
          compact
        />
      }
      questionLoading={questionLoading}
      translationError={translationError}
      switchLanguage
      sectionRef={sectionRef}
      questionRef={questionRef}
      reviewedIds={reviewedIds}
      id={id}
      question={question}
      questionError={error}
      solutionLoading={solutionLoading}
      retryQuestion={retry}
    />
  );
}

export function ExamReviewContent({
  cert,
  session,
  report,
  filter,
  onReview,
  sectionRef,
  questionRef,
  memoryTagFor,
  reviewedIds,
  id,
  question,
  questionError,
  questionLoading,
  translationError,
  solutionLoading,
  retryQuestion,
  grades,
  headerAction,
  switchLanguage,
}: Omit<ReviewProps, 'bank' | 'activeId'> & {
  reviewedIds: string[];
  id: string;
  question: RevealedQuestion | null;
  questionError?: Error;
  questionLoading?: boolean;
  translationError?: Error;
  solutionLoading?: boolean;
  retryQuestion?: () => void;
  headerAction?: ReactNode;
  switchLanguage?: boolean;
}) {
  const { t } = useUiTranslation();
  if (!filter) return null;
  const pos = reviewedIds.indexOf(id);
  const selected = id ? exSel(session, id) : [];
  const status: ReviewStatus | undefined = question
    ? examReviewStatus(selected, requireGrade(grades, id))
    : undefined;
  const { total: n, correct, unanswered: un } = report;
  const filters: [ReviewFilter, string][] = [
    ['all', t('exam.filterCount', { label: t('exam.all'), count: n })],
    ['correct', t('exam.filterCount', { label: t('common.correct'), count: correct })],
    ['incorrect', t('exam.filterCount', { label: t('common.incorrect'), count: n - correct - un })],
    ['unanswered', t('exam.filterCount', { label: t('exam.blank'), count: un })],
    ['missed', t('exam.filterCount', { label: t('exam.missed'), count: n - correct })],
  ];

  return (
    <section
      ref={sectionRef}
      className="review flex scroll-mt-24 flex-col gap-4 [&_h3]:text-lg"
      id="exam-review"
      aria-labelledby="review-heading"
    >
      <h3 id="review-heading">{t('exam.review')}</h3>
      <div
        className="review-filters flex flex-wrap gap-2 [&>button]:min-h-11"
        role="group"
        aria-label={t('exam.filter')}
      >
        {filters.map(([value, label]) => (
          <Button
            key={value}
            variant={filter === value ? 'default' : 'secondary'}
            className="review-filter px-3 text-[13px] font-semibold"
            data-review-filter={value}
            aria-pressed={filter === value}
            onClick={() => onReview(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      {id ? (
        <div
          className="rv group/review"
          data-status={status}
        >
          <QuestionFrame
            ref={questionRef}
            revision={id}
            className="panel qcard scroll-mt-24 rounded-2xl border border-border bg-card p-[clamp(16px,2.5vw,26px)] shadow-sm max-md:rounded-xl max-md:p-3 max-md:shadow-none"
            loading={(!question && !questionError) || questionLoading || solutionLoading}
          >
            {!question ? (
              <QuestionLoadError
                retry={retryQuestion}
                loading={!questionError}
              />
            ) : (
              <>
                <QuestionCard
                  question={question}
                  number={session.ids.indexOf(id) + 1}
                  selected={selected}
                  mode="review"
                  headerAction={headerAction}
                  showResult
                  status={status}
                  memoryTag={
                    memoryTagFor ? (
                      memoryTagFor(id)
                    ) : (
                      <MemoryTag
                        cert={cert.id}
                        id={id}
                      />
                    )
                  }
                />
                {questionLoading && (
                  <span
                    className="sr-only"
                    role="status"
                  >
                    {t('loading.question')}
                  </span>
                )}
                {translationError && <QuestionLoadError retry={retryQuestion} />}
                <div className="hint review-answer mt-3.5 text-[13px] leading-[1.8] text-muted">
                  <b>{t('exam.selected')}</b> {answerLetters(question, selected)} ·{' '}
                  <b className="answer-right text-ok">{t('question.rightColon')}</b>{' '}
                  {answerLetters(question, question.a)}
                </div>
                <div className="feedback review-explain mt-6 rounded-xl border border-line bg-surface-alt p-4 max-md:p-3 [&_h4]:mb-1.5 [&_h4]:text-[15px] [&_h4]:font-bold">
                  <Explanation
                    question={question}
                    switchLanguage={switchLanguage}
                    loading={solutionLoading}
                    error={questionError}
                    retry={retryQuestion}
                  />
                </div>
              </>
            )}
          </QuestionFrame>
          <div className="review-pager flex flex-wrap items-center justify-between gap-3 [&_span]:text-center [&_span]:text-[13px] [&_span]:font-bold [&_span]:text-muted max-md:[&>button]:flex-1">
            <Button
              variant="outline"
              id="btn-review-prev"
              disabled={pos === 0}
              onClick={() => onReview(filter, reviewedIds[pos - 1])}
            >
              <Icon name="arrowL" />
              {t('exam.previous')}
            </Button>
            <span>
              {t('exam.filterPosition', { position: pos + 1, total: reviewedIds.length })}
            </span>
            <Button
              variant="outline"
              id="btn-review-next"
              disabled={pos === reviewedIds.length - 1}
              onClick={() => onReview(filter, reviewedIds[pos + 1])}
            >
              {t('exam.next')} <Icon name="arrowR" />
            </Button>
          </div>
        </div>
      ) : (
        <p className="panel review-empty rounded-[16px] border border-line bg-surface p-4 text-muted shadow-panel">
          {t('exam.emptyFilter')}
        </p>
      )}
    </section>
  );
}
