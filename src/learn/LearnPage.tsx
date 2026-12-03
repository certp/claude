import { Eye, EyeOff, LayoutGrid, ListOrdered, RefreshCw, Shuffle } from 'lucide-react';
import type { CSSProperties } from 'react';

import { hasSolution } from '../catalog/question-reader';
import type { Certificate, ReadableQuestionBank, LearnSession } from '../catalog/types';
import { useUiTranslation } from '../core/i18n';
import type { SessionStore } from '../core/session-store';
import { useUiLanguage } from '../core/useLanguagePreference';
import { hasPriorityFilter } from '../memory/memory-view';
import { MemoryTag } from '../memory/MemoryTag';
import { learnLayoutClass, practiceMainClass, questionPanelClass } from '../ui/classes';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { DrawerContent, DrawerTitle, DrawerTrigger } from '../ui/components/drawer';
import { ToggleGroup, ToggleGroupItem } from '../ui/components/toggle-group';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { LanguageSelect } from '../ui/LanguageSelect';
import { Topbar, QuestionMap, useCompactWorkspace } from '../ui/PracticeLayout';
import { QuestionCard, Feedback } from '../ui/QuestionCard';
import { QuestionDrawer } from '../ui/QuestionDrawer';
import { QuestionLoadError } from '../ui/QuestionLoadError';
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
      className="max-[1024px]:min-h-screen max-[1024px]:bg-workspace"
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
              ' mx-auto w-full max-w-[1240px] max-[1024px]:max-w-[900px] min-[1800px]:max-w-[1440px] min-[1024px]:col-start-2 min-[1024px]:row-start-1 min-[1024px]:gap-2'
            }
          >
            <div
              className={practiceMainClass + ' min-[1024px]:gap-2'}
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
                    className={questionPanelClass + ' scroll-mt-20'}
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
                  <div className="qfoot sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-sm max-[760px]:px-2 max-[1024px]:flex-nowrap max-[1024px]:justify-start max-[1024px]:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-[1024px]:shadow-none max-[1024px]:[&>#btn-check:disabled]:bg-primary-soft max-[1024px]:[&>#btn-check:disabled]:text-primary [&>button:disabled]:border-muted [&>button:disabled]:bg-secondary [&>button:disabled]:text-gray-ink [&>button:disabled]:opacity-100 max-[1024px]:[&>button:disabled]:border-transparent">
                    <Button
                      variant="outline"
                      className="btn min-h-11 border-muted bg-card px-3 font-semibold hover:bg-secondary max-[1024px]:size-11 max-[1024px]:border-transparent max-[1024px]:bg-secondary max-[1024px]:px-0"
                      id="btn-prev"
                      aria-label={t('exam.previous')}
                      disabled={s.idx === 0}
                      onClick={() => go(s.idx - 1)}
                    >
                      <Icon name="arrowL" />
                      <span className="max-[1024px]:sr-only">{t('exam.previous')}</span>
                    </Button>
                    {compact && (
                      <QuestionDrawer
                        open={mapOpen}
                        onOpenChange={setMapOpen}
                      >
                        <DrawerTrigger
                          render={
                            <Button
                              variant="outline"
                              id="learn-map-open"
                              className="size-11 shrink-0 border-transparent bg-secondary px-0 shadow-none min-[761px]:size-auto min-[761px]:min-h-11 min-[761px]:px-3"
                              aria-label={t('common.questionList')}
                            >
                              <LayoutGrid
                                className="size-5"
                                aria-hidden="true"
                              />
                              <span className="max-[760px]:sr-only">
                                {t('common.questionList')}
                              </span>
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
                        className="btn primary min-h-11 flex-1 font-semibold min-[761px]:flex-none min-[761px]:max-[1024px]:ml-auto"
                        id="btn-next"
                        disabled={s.idx === n - 1}
                        onClick={() => go(s.idx + 1)}
                      >
                        {t('exam.next')} <Icon name="arrowR" />
                      </Button>
                    ) : (
                      <Button
                        variant="default"
                        className="btn primary min-h-11 min-w-0 flex-1 px-2 font-semibold whitespace-normal min-[761px]:flex-none min-[761px]:max-[1024px]:ml-auto sm:px-3"
                        id="btn-check"
                        disabled={pending || checked || selected.length !== q.m}
                        onClick={check}
                      >
                        <Icon name="check" />
                        {pending || (checked && !questionError)
                          ? t('learn.checkingShort')
                          : t('learn.check')}{' '}
                        <span className="kbd rounded-[5px] border border-current px-1.5 text-[11px] max-[1024px]:hidden">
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
        className="min-h-11 flex-1 px-2 max-[1024px]:justify-start sm:flex-none min-[1024px]:min-h-9"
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
        <span className="min-[1024px]:max-[1199px]:sr-only">
          {priorityOrder ? t('learn.shuffleAnswers') : t('learn.shuffle')}
        </span>
      </Button>
      <Button
        variant={reveal ? 'default' : 'outline'}
        className="min-h-11 flex-1 px-2 max-[760px]:justify-start sm:min-h-9 sm:flex-none"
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
        <span className="min-[1024px]:max-[1199px]:sr-only">
          {reveal ? t('learn.hideAnswers') : t('learn.showAnswers')}
        </span>
      </Button>
      <Button
        variant="outline"
        className="min-h-11 flex-1 px-2 max-[760px]:justify-start sm:min-h-9 sm:flex-none"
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
        <span className="min-[1024px]:max-[1199px]:sr-only">{t('learn.round')}</span>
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
