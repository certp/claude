import { Eye, EyeOff, LayoutGrid, ListOrdered, RefreshCw, Shuffle } from 'lucide-react';
import type { CSSProperties } from 'react';

import { hasSolution } from '#/catalog/question-reader.ts';
import type { Certificate, ReadableQuestionBank, LearnSession } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import type { SessionStore } from '#/core/session-store.ts';
import { useUiLanguage } from '#/core/useLanguagePreference.ts';
import { hasPriorityFilter } from '#/memory/memory-view.ts';
import { MemoryTag } from '#/memory/MemoryTag.tsx';
import { learnLayoutClass, practiceMainClass, questionPanelClass } from '#/practice/classes.ts';
import { Topbar, QuestionMap, useCompactWorkspace } from '#/practice/PracticeLayout.tsx';
import { LanguageSelect } from '#/practice/question/LanguageSelect.tsx';
import { QuestionCard, Feedback } from '#/practice/question/QuestionCard.tsx';
import { QuestionFrame } from '#/practice/question/QuestionFrame.tsx';
import { QuestionLoadError } from '#/practice/question/QuestionLoadError.tsx';
import { QuestionDrawer } from '#/practice/QuestionDrawer.tsx';
import { Button } from '#/ui/components/button.tsx';
import { Card } from '#/ui/components/card.tsx';
import { DrawerContent, DrawerTitle, DrawerTrigger } from '#/ui/components/drawer.tsx';
import { ToggleGroup, ToggleGroupItem } from '#/ui/components/toggle-group.tsx';
import { ConfirmDialog } from '#/ui/ConfirmDialog.tsx';
import { Icon } from '#/ui/Icon.tsx';

import { selectedDomains, selectedMemoryFilters } from './learn-session';
import { LearnFilterDialog } from './LearnFilterDialog';
import { LearnProgressPanel } from './LearnProgressPanel';
import { useLearnSession } from './useLearnSession';

export function LearnPage({
  cert,
  bank,
  session: s,
  store,
}: {
  cert: Certificate;
  bank: ReadableQuestionBank;
  session: LearnSession;
  store: SessionStore<LearnSession>;
}) {
  const { t } = useUiTranslation();
  const model = useLearnSession(bank, s, store);
  const {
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
    items,
    reveal,
    confirmReset,
    setConfirmReset,
    mapOpen,
    setMapOpen,
    card,
    go,
    select,
    check,
    applyFilters,
    reset,
  } = model;
  const resultReady = checked && q !== null && hasSolution(q);
  const compact = useCompactWorkspace();
  const filter = (
    <LearnFilterDialog
      bank={bank}
      domains={selectedDomains(bank, s)}
      memoryFilters={selectedMemoryFilters(s)}
      deadline={s.examDeadline}
      onApply={applyFilters}
    />
  );

  return (
    <div
      aria-busy={pending}
      className="max-lg:min-h-screen max-lg:bg-workspace"
    >
      {pending && (
        <p
          role="status"
          className="sr-only"
        >
          {t('learn.checking')}
        </p>
      )}
      <div inert={pending}>
        <Topbar
          cert={cert}
          count={bank.qs.length}
          mode="learn"
          actions={(onAction) => (
            <LearnQuickActions
              model={model}
              onAction={onAction}
            />
          )}
        >
          <LearnSettings model={model} />
        </Topbar>
        <div
          className={learnLayoutClass}
          style={{ '--accent': cert.accent } as CSSProperties}
        >
          {!compact && (
            <QuestionMap
              items={items}
              current={s.idx}
              onGo={go}
              open={mapOpen}
              setOpen={setMapOpen}
              header={filter}
            />
          )}
          <main
            className={
              practiceMainClass +
              ' mx-auto w-full max-w-[1240px] max-lg:max-w-[900px] lg:col-start-2 lg:row-start-1 lg:gap-2 3xl:max-w-[1440px]'
            }
          >
            <div
              className={practiceMainClass + ' lg:gap-2'}
              id="main-slot"
            >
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
                  filter={compact ? filter : undefined}
                />
              )}
              {!id ? (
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
                  <QuestionFrame
                    ref={card}
                    revision={id}
                    className={questionPanelClass + ' scroll-mt-20'}
                    loading={(!q && !questionError) || questionLoading || solutionLoading}
                  >
                    {!q ? (
                      <QuestionLoadError
                        retry={retryQuestion}
                        loading={!questionError}
                      />
                    ) : (
                      <>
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
                        {questionLoading && (
                          <span
                            className="sr-only"
                            role="status"
                          >
                            {t('loading.question')}
                          </span>
                        )}
                        {translationError && <QuestionLoadError retry={retryQuestion} />}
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
                      </>
                    )}
                  </QuestionFrame>
                  <div className="qfoot sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-sm max-lg:flex-nowrap max-lg:justify-start max-lg:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-lg:shadow-none max-md:px-2">
                    <Button
                      variant="secondary"
                      className="btn min-h-11 px-3 font-semibold max-lg:size-11 max-lg:px-0"
                      id="btn-prev"
                      aria-label={t('exam.previous')}
                      disabled={s.idx === 0}
                      onClick={() => go(s.idx - 1)}
                    >
                      <Icon name="arrowL" />
                      <span className="max-lg:sr-only">{t('exam.previous')}</span>
                    </Button>
                    {compact && (
                      <QuestionDrawer
                        open={mapOpen}
                        onOpenChange={setMapOpen}
                      >
                        <DrawerTrigger
                          render={
                            <Button
                              variant="secondary"
                              id="learn-map-open"
                              className="size-11 shrink-0 px-0 md:size-auto md:min-h-11 md:px-3"
                              aria-label={t('common.questionList')}
                            >
                              <LayoutGrid
                                className="size-5"
                                aria-hidden="true"
                              />
                              <span className="max-md:sr-only">{t('common.questionList')}</span>
                            </Button>
                          }
                        />
                        <DrawerContent aria-describedby={undefined}>
                          <DrawerTitle className="px-2 py-3 pr-12 text-base font-semibold">
                            {t('common.questionList')}
                          </DrawerTitle>
                          <QuestionMap
                            items={items}
                            current={s.idx}
                            onGo={go}
                            open={mapOpen}
                            setOpen={setMapOpen}
                            drawer
                          />
                        </DrawerContent>
                      </QuestionDrawer>
                    )}
                    {resultReady ? (
                      <Button
                        variant="default"
                        className="btn primary min-h-11 flex-1 font-semibold md:flex-none md:max-lg:ml-auto"
                        id="btn-next"
                        disabled={s.idx === n - 1}
                        onClick={() => go(s.idx + 1)}
                      >
                        {t('exam.next')} <Icon name="arrowR" />
                      </Button>
                    ) : (
                      <Button
                        variant="default"
                        className="btn primary min-h-11 min-w-0 flex-1 px-2 font-semibold whitespace-normal sm:px-3 md:flex-none md:max-lg:ml-auto"
                        id="btn-check"
                        disabled={pending || !q || checked || selected.length !== q.m}
                        onClick={check}
                      >
                        <Icon name="check" />
                        {pending || (checked && !questionError)
                          ? t('learn.checkingShort')
                          : t('learn.check')}{' '}
                        <span className="kbd rounded-[5px] border border-current px-1.5 text-[11px] max-lg:hidden">
                          Enter
                        </span>
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          </main>
        </div>
        {confirmReset && (
          <ConfirmDialog
            title={t('learn.newRoundQuestion')}
            confirmLabel={t('learn.newRoundConfirm')}
            danger
            onCancel={() => setConfirmReset(false)}
            onConfirm={reset}
          >
            {t('learn.newRoundWarning')}
          </ConfirmDialog>
        )}
      </div>
    </div>
  );
}

type LearnModel = ReturnType<typeof useLearnSession>;

function LearnQuickActions({ model, onAction }: { model: LearnModel; onAction?: () => void }) {
  const { t } = useUiTranslation();
  const { s, reveal, setReveal, reorder, setConfirmReset, reset } = model;
  const priorityOrder = hasPriorityFilter(selectedMemoryFilters(s));

  return (
    <>
      <Button
        variant="outline"
        className="min-h-11 flex-1 px-2 max-lg:justify-start sm:flex-none lg:min-h-9"
        id="btn-reshuffle"
        aria-label={priorityOrder ? t('learn.shuffleAnswers') : t('learn.shuffle')}
        title={priorityOrder ? t('learn.shuffleAnswersHelp') : t('learn.shuffleHelp')}
        onClick={() => {
          onAction?.();
          reorder(true, {}, true);
        }}
      >
        <Shuffle
          className="size-4"
          aria-hidden="true"
        />
        <span className="lg:max-laptop:sr-only">
          {priorityOrder ? t('learn.shuffleAnswers') : t('learn.shuffle')}
        </span>
      </Button>
      <Button
        variant={reveal ? 'default' : 'outline'}
        className="min-h-11 flex-1 px-2 max-md:justify-start sm:min-h-9 sm:flex-none"
        id="btn-reveal"
        aria-pressed={reveal}
        aria-label={reveal ? t('learn.hideAnswers') : t('learn.showAnswers')}
        title={reveal ? t('learn.hideAnswers') : t('learn.showHelp')}
        onClick={() => {
          onAction?.();
          setReveal(!reveal);
        }}
      >
        {reveal ? (
          <EyeOff
            className="size-4"
            aria-hidden="true"
          />
        ) : (
          <Eye
            className="size-4"
            aria-hidden="true"
          />
        )}
        <span className="lg:max-laptop:sr-only">
          {reveal ? t('learn.hideAnswers') : t('learn.showAnswers')}
        </span>
      </Button>
      <Button
        variant="outline"
        className="min-h-11 flex-1 px-2 max-md:justify-start sm:min-h-9 sm:flex-none"
        id="btn-reset"
        aria-label={t('learn.newRound')}
        title={t('learn.newRoundHelp')}
        onClick={() => {
          onAction?.();
          if (Object.keys(s.checked).length || Object.keys(s.ans).length) setConfirmReset(true);
          else reset();
        }}
      >
        <RefreshCw
          className="size-4"
          aria-hidden="true"
        />
        <span className="lg:max-laptop:sr-only">{t('learn.round')}</span>
      </Button>
    </>
  );
}

function LearnSettings({ model }: { model: LearnModel }) {
  const { t } = useUiTranslation();
  const { s, reorder } = model;
  const [uiLanguage, setUiLanguage] = useUiLanguage();

  return (
    <>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <LanguageSelect
          id="ui-language-select"
          kind="ui"
          language={uiLanguage}
          onChange={setUiLanguage}
        />
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">{t('learn.order')}</span>
          <ToggleGroup
            value={[s.shuffle ? 'rnd' : 'seq']}
            onValueChange={(values) => {
              if (values[0]) reorder(values[0] === 'rnd');
            }}
            aria-label={t('learn.order')}
            className="seg grid w-full auto-cols-fr grid-flow-col gap-1 rounded-lg bg-surface-alt p-1"
            title={t('learn.order')}
          >
            <ToggleGroupItem
              data-order="seq"
              value="seq"
              className="inline-flex min-h-10 items-center justify-center gap-1 rounded-md px-2 text-sm font-semibold text-muted hover:bg-card aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:min-h-8"
              title={t('learn.original')}
              aria-label={t('learn.original')}
            >
              <ListOrdered
                className="size-4"
                aria-hidden="true"
              />
              <span className="ml-1">{t('learn.original')}</span>
            </ToggleGroupItem>
            <ToggleGroupItem
              data-order="rnd"
              value="rnd"
              className="inline-flex min-h-10 items-center justify-center gap-1 rounded-md px-2 text-sm font-semibold text-muted hover:bg-card aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:min-h-8"
              title={t('learn.random')}
              aria-label={t('learn.random')}
            >
              <Shuffle
                className="size-4"
                aria-hidden="true"
              />
              <span className="ml-1">{t('learn.random')}</span>
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>
    </>
  );
}
