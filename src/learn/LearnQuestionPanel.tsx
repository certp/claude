import { hasSolution } from '#/catalog/question-reader.ts';
import type { Certificate, ReadableQuestionBank } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { MemoryTag } from '#/memory/MemoryTag.tsx';
import { questionPanelClass } from '#/practice/classes.ts';
import { Button } from '#/ui/components/button.tsx';
import { Card } from '#/ui/components/card.tsx';
import { Icon } from '#/ui/Icon.tsx';
import { LanguageSelect } from '#/ui/LanguageSelect.tsx';
import { QuestionCard } from '#/practice/question/QuestionCard.tsx';
import { QuestionLoadError } from '#/practice/question/QuestionLoadError.tsx';
import { Feedback } from '#/practice/question/Feedback.tsx';

import { LearnProgressPanel } from './LearnProgressPanel';
import type { useLearnSession } from './useLearnSession';

export function LearnQuestionPanel({
  cert,
  bank,
  model,
}: {
  cert: Certificate;
  bank: ReadableQuestionBank;
  model: ReturnType<typeof useLearnSession>;
}) {
  const { t } = useUiTranslation();
  const {
    s,
    q,
    questionError,
    solutionLoading,
    questionLoading,
    translationError,
    retryQuestion,
    id,
    n,
    selected,
    checked,
    pending,
    gradesPending,
    reveal,
    card,
    go,
    select,
    check,
    applyFilters,
  } = model;
  const resultReady = checked && q !== null && hasSolution(q);

  return (
    <>
      {gradesPending ? (
        <p
          role="status"
          className="text-sm text-muted"
        >
          {t('learn.loadingProgress')}
        </p>
      ) : (
        <LearnProgressPanel
          bank={bank}
          model={model}
        />
      )}
      {id && !q ? (
        <Card
          className={questionPanelClass}
          role={questionError ? 'alert' : 'status'}
        >
          {questionError ? (
            <QuestionLoadError retry={retryQuestion} />
          ) : (
            t('loading.question')
          )}
        </Card>
      ) : !q ? (
        <Card className={questionPanelClass}>
          <h3>{t('learn.noQuestions')}</h3>
          <p className="sub text-sm text-muted">{t('learn.changeFilter')}</p>
          <Button
            variant="outline"
            id="memory-all"
            onClick={() => applyFilters([], [])}
          >
            {t('learn.allQuestions')}
          </Button>
        </Card>
      ) : (
        <>
          <Card
            ref={card}
            className={questionPanelClass + ' scroll-mt-32 sm:scroll-mt-20'}
          >
            <QuestionCard
              question={q}
              number={s.idx + 1}
              selected={selected}
              checked={checked}
              mode="learn"
              showResult={resultReady}
              onSelect={select}
              headerAction={
                <LanguageSelect
                  id="question-language-select"
                  kind="study"
                  language={model.language}
                  onChange={model.setLanguage}
                  compact
                />
              }
              memoryTag={
                <MemoryTag
                  cert={cert.id}
                  id={id}
                  deadline={s.examDeadline}
                />
              }
            />
            {(questionLoading || translationError) && (
              <QuestionLoadError
                loading={questionLoading}
                retry={retryQuestion}
              />
            )}
            {checked && hasSolution(q) ? (
              <Feedback
                question={q}
                selected={selected}
                reveal={reveal}
                explanationOptions={{
                  switchLanguage: true,
                  loading: solutionLoading,
                  error: questionError,
                  retry: retryQuestion,
                }}
              />
            ) : checked ? (
              <div className="mt-3.5 text-sm text-muted">
                <QuestionLoadError
                  loading={!questionError}
                  retry={retryQuestion}
                />
              </div>
            ) : (
              q.m > 1 && (
                <div className="hint mt-3.5 text-[13px] text-muted">
                  {t('learn.selectedCount', { selected: selected.length, total: q.m })}
                </div>
              )
            )}
          </Card>
          <div className="qfoot sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-sm [&>button:disabled]:border-muted [&>button:disabled]:bg-secondary [&>button:disabled]:text-gray-ink [&>button:disabled]:opacity-100">
            <Button
              variant="outline"
              className="btn min-h-11 border-muted bg-card px-3 font-semibold hover:bg-secondary"
              id="btn-prev"
              disabled={s.idx === 0}
              onClick={() => go(s.idx - 1)}
            >
              <Icon name="arrowL" />
              {t('exam.previous')}
            </Button>
            {resultReady ? (
              <Button
                variant="default"
                className="btn primary min-h-11 flex-1 font-semibold sm:flex-none"
                id="btn-next"
                disabled={s.idx === n - 1}
                onClick={() => go(s.idx + 1)}
              >
                {t('exam.next')} <Icon name="arrowR" />
              </Button>
            ) : (
              <Button
                variant="default"
                className="btn primary min-h-11 min-w-0 flex-1 px-2 font-semibold whitespace-normal sm:flex-none sm:px-3"
                id="btn-check"
                disabled={pending || checked || selected.length !== q.m}
                onClick={check}
              >
                <Icon name="check" />
                {pending || (checked && !questionError)
                  ? t('learn.checkingShort')
                  : t('learn.check')}{' '}
                <span className="kbd rounded-[5px] border border-current px-1.5 text-[11px] max-[760px]:hidden">
                  Enter
                </span>
              </Button>
            )}
          </div>
        </>
      )}
    </>
  );
}
