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
  Language,
} from '../catalog/types';
import { useQuestionReader } from '../catalog/useQuestionReader';
import { displayedQuestion } from '../core/question-session.ts';
import { useLanguagePreference } from '../core/useLanguagePreference';
import { MemoryTag } from '../memory/MemoryTag';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { Icon } from '../ui/Icon';
import { LanguageSelect } from '../ui/LanguageSelect';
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
  const [language, setLanguage] = useLanguagePreference();
  const { filter, id: activeId } = selection ?? {};
  const sectionRef = useRef<HTMLElement>(null);
  const questionRef = useRef<HTMLElement>(null);
  const reviewedIds = filter ? examReviewIds(session.ids, session.ans, filter, grades) : [];
  const id = activeId && reviewedIds.includes(activeId) ? activeId : reviewedIds[0];
  const { question: rawQuestion, error, retry } = useQuestionReader(
    bank,
    id,
    true,
    language === 'en' ? 'en' : 'both',
  );
  if (rawQuestion && !hasSolution(rawQuestion)) throw new Error('Question solution is missing');
  const question = rawQuestion ? displayedQuestion(rawQuestion, session) : null;
  const ready = !id || rawQuestion?.id === id;

  // The question is decrypted asynchronously. Scroll only after its card has committed,
  // not while the document ends at the short loading placeholder.
  useLayoutEffect(() => {
    if (!selection || !ready) return;
    const target = questionRef.current ?? sectionRef.current;
    target?.scrollIntoView({ behavior: 'instant', block: 'start', inline: 'nearest' });
  }, [selection, ready]);

  return (
    <ExamReviewContent
      {...props}
      filter={filter}
      language={language}
      onLanguageChange={setLanguage}
      sectionRef={sectionRef}
      questionRef={questionRef}
      reviewedIds={reviewedIds}
      id={id}
      question={question}
      questionError={error}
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
  retryQuestion,
  grades,
  language = 'en',
  onLanguageChange,
}: Omit<ReviewProps, 'bank' | 'activeId'> & {
  reviewedIds: string[];
  id: string;
  question: Question | null;
  questionError?: Error;
  retryQuestion?: () => void;
  language?: Language;
  onLanguageChange?: (language: Language) => void;
}) {
  if (!filter) return null;
  const pos = reviewedIds.indexOf(id);
  const selected = id ? exSel(session, id) : [];
  const status: ReviewStatus | undefined = question
    ? examReviewStatus(selected, requireGrade(grades, id))
    : undefined;
  const { total: n, correct, unanswered: un } = report;
  const filters: [ReviewFilter, string][] = [
    ['all', `Tất cả (${n})`],
    ['correct', `Đúng (${correct})`],
    ['incorrect', `Sai (${n - correct - un})`],
    ['unanswered', `Bỏ trống (${un})`],
    ['missed', `Chưa đúng (${n - correct})`],
  ];

  return (
    <section
      ref={sectionRef}
      className="review flex scroll-mt-24 flex-col gap-4 [&_h3]:text-lg"
      id="exam-review"
      aria-labelledby="review-heading"
    >
      <h3 id="review-heading">Xem lại câu trả lời</h3>
      <div
        className="review-filters flex flex-wrap gap-2 [&>button]:min-h-11"
        role="group"
        aria-label="Lọc câu hỏi theo kết quả"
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
            <div className="hint review-answer mt-3.5 text-[13px] leading-[1.8] text-muted">
              <b>Bạn chọn:</b> {answerLetters(question, selected)} ·{' '}
              <b className="answer-right text-ok">Đáp án đúng:</b>{' '}
              {answerLetters(question, question.a)}
            </div>
            {(question.e || question.v?.e || question.tip) && (
              <div className="feedback review-explain mt-5 rounded-[14px] border border-line bg-surface-alt px-4 py-4 [&_h4]:mb-1.5 [&_h4]:text-[15px] [&_h4]:font-bold">
                {(question.v?.e || question.hasLocalizedExplanation) && onLanguageChange && (
                  <div className="mb-3 max-w-64">
                    <LanguageSelect
                      id="review-language-select"
                      language={language}
                      onChange={onLanguageChange}
                    />
                  </div>
                )}
                <Explanation
                  question={question}
                  language={language}
                />
              </div>
            )}
          </Card>
          <div className="review-pager flex flex-wrap items-center justify-between gap-3 [&_span]:text-center [&_span]:text-[13px] [&_span]:font-bold [&_span]:text-muted max-[760px]:[&>button]:flex-1">
            <Button
              variant="outline"
              id="btn-review-prev"
              disabled={pos === 0}
              onClick={() => onReview(filter, reviewedIds[pos - 1])}
            >
              <Icon name="arrowL" />
              Câu trước
            </Button>
            <span>
              {pos + 1}/{reviewedIds.length} trong bộ lọc
            </span>
            <Button
              variant="outline"
              id="btn-review-next"
              disabled={pos === reviewedIds.length - 1}
              onClick={() => onReview(filter, reviewedIds[pos + 1])}
            >
              Câu tiếp <Icon name="arrowR" />
            </Button>
          </div>
        </div>
      ) : (
        <p className="panel review-empty rounded-[16px] border border-line bg-surface p-4 text-muted shadow-panel">
          Không có câu hỏi trong bộ lọc này.
        </p>
      )}
    </section>
  );
}
