import type { ReactNode, RefObject } from 'react';
import React, { useLayoutEffect, useRef } from 'react';

import { hasSolution, requireGrade } from '../catalog/question-reader';
import type {
  Certificate,
  ReadableQuestionBank,
  Question,
  ExamResultSession,
  ExamReport,
  ReviewFilter,
  ReviewStatus,
  QuestionGrades,
  StudyLanguage,
} from '../catalog/types';
import { useQuestionReader } from '../catalog/useQuestionReader';
import { useUiTranslation } from '../core/i18n';
import type { ExplanationPreference } from '../core/language';
import { displayedQuestion } from '../core/question-session.ts';
import { useExplanationLanguage, useStudyQuestionLanguage } from '../core/useLanguagePreference';
import { MemoryTag } from '../memory/MemoryTag';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { Icon } from '../ui/Icon';
import { LanguageAssistance, LanguageSelect } from '../ui/LanguageSelect';
import { QuestionCard, Explanation } from '../ui/QuestionCard';
import { QuestionLoadError } from '../ui/QuestionLoadError';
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
  const languageModel = useStudyQuestionLanguage();
  const [explanationLanguage, explanationPreference, setExplanationPreference] =
    useExplanationLanguage();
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
  } = useQuestionReader(
    bank,
    id,
    true,
    languageModel.questionLanguage,
    explanationLanguage,
    languageModel.translationLocale,
  );
  if (rawQuestion && !hasSolution(rawQuestion)) throw new Error('Question solution is missing');
  const question = rawQuestion ? displayedQuestion(rawQuestion, session) : null;
  const ready = !id || rawQuestion?.id === id;

  // The question is decrypted asynchronously. Scroll only after its card has committed,
  // not while the document ends at the short loading placeholder.
  useLayoutEffect(() => {
    if (!selection) {
      lastScrolledSelection.current = null;
      return;
    }
    if (!ready || lastScrolledSelection.current === selection) return;
    lastScrolledSelection.current = selection;
    const target = questionRef.current ?? sectionRef.current;
    target?.scrollIntoView({ behavior: 'instant', block: 'start', inline: 'nearest' });
  }, [selection, ready]);

  return (
    <ExamReviewContent
      {...props}
      filter={filter}
      headerAction={
        <LanguageAssistance
          model={languageModel}
          loading={questionLoading}
        />
      }
      questionLoading={questionLoading}
      translationError={translationError}
      explanationPreference={explanationPreference}
      onExplanationChange={setExplanationPreference}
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
  language = 'en',
  onLanguageChange,
  headerAction,
  explanationPreference = 'auto',
  onExplanationChange,
}: Omit<ReviewProps, 'bank' | 'activeId'> & {
  reviewedIds: string[];
  id: string;
  question: Question | null;
  questionError?: Error;
  questionLoading?: boolean;
  translationError?: Error;
  solutionLoading?: boolean;
  retryQuestion?: () => void;
  language?: StudyLanguage;
  onLanguageChange?: (language: StudyLanguage) => void;
  headerAction?: ReactNode;
  explanationPreference?: ExplanationPreference;
  onExplanationChange?: (language: ExplanationPreference) => void;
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
          <button
            key={value}
            type="button"
            className="review-filter cursor-pointer rounded-full border border-line bg-surface px-3 py-2 text-[13px] font-bold text-muted hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:shadow-sm max-[760px]:min-h-11"
            data-review-filter={value}
            aria-pressed={filter === value}
            onClick={() => onReview(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {id && (onLanguageChange || onExplanationChange) && (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {onLanguageChange && (
            <LanguageSelect
              id="review-language-select"
              kind="study"
              language={language}
              onChange={onLanguageChange}
            />
          )}
          {onExplanationChange && (
            <LanguageSelect
              id="review-explanation-language-select"
              kind="explanation"
              language={explanationPreference}
              onChange={onExplanationChange}
            />
          )}
        </div>
      )}
      {id && !question ? (
        <div className="min-h-[calc(100dvh-6rem)] text-sm text-muted">
          <QuestionLoadError
            retry={retryQuestion}
            loading={!questionError}
          />
        </div>
      ) : question ? (
        <div
          className="rv group/review"
          data-status={status}
        >
          <Card
            ref={questionRef}
            className="panel qcard scroll-mt-24 rounded-2xl border border-border bg-card p-[clamp(16px,2.5vw,26px)] shadow-sm max-[760px]:p-4"
          >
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
            {(questionLoading || translationError) && (
              <QuestionLoadError
                loading={questionLoading}
                retry={retryQuestion}
              />
            )}
            <div className="hint review-answer mt-3.5 text-[13px] leading-[1.8] text-muted">
              <b>{t('exam.selected')}</b> {answerLetters(question, selected)} ·{' '}
              <b className="answer-right text-ok">{t('question.rightColon')}</b>{' '}
              {answerLetters(question, question.a)}
            </div>
            <div className="feedback review-explain mt-5 rounded-[14px] border border-line bg-surface-alt px-4 py-4 [&_h4]:mb-1.5 [&_h4]:text-[15px] [&_h4]:font-bold">
              <Explanation
                question={question}
                switchLanguage={!!onExplanationChange}
                loading={solutionLoading}
                error={questionError}
                retry={retryQuestion}
              />
            </div>
          </Card>
          <div className="review-pager flex flex-wrap items-center justify-between gap-3 [&_span]:text-center [&_span]:text-[13px] [&_span]:font-bold [&_span]:text-muted max-[760px]:[&>button]:flex-1">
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
