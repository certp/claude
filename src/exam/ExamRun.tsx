import { Link } from '@tanstack/react-router';
import { produce } from 'immer';
import { Bookmark, Eraser, LayoutGrid, X } from 'lucide-react';
import type { CSSProperties } from 'react';
import React, { useEffect, useState, useSyncExternalStore } from 'react';

import type {
  Certificate,
  ReadableQuestionBank,
  ExamRunSession,
  ExamSession,
} from '../catalog/types';
import { useQuestionReader } from '../catalog/useQuestionReader';
import { useUiTranslation } from '../core/i18n';
import { displayedQuestion } from '../core/question-session.ts';
import type { SessionAction } from '../core/session-store';
import { useQuestionLanguage } from '../core/useLanguagePreference';
import { fmtTime } from '../core/utils.ts';
import { segmentClass } from '../ui/classes';
import { Button } from '../ui/components/button';
import { Card } from '../ui/components/card';
import { DrawerClose, DrawerContent, DrawerTitle, DrawerTrigger } from '../ui/components/drawer';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { QuestionMap, Progress } from '../ui/PracticeLayout';
import { QuestionCard } from '../ui/QuestionCard';
import { QuestionDrawer } from '../ui/QuestionDrawer';
import { QuestionLoadError } from '../ui/QuestionLoadError';
import { useKeyboard, useQuestionNavigation } from '../ui/usePractice';
import { examProgress, exSel } from './exam-session.ts';

const mobileQuery = '(max-width: 900px)';

function subscribeMobile(onChange: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function isMobile() {
  return window.matchMedia(mobileQuery).matches;
}

function Timer({ start }: { start: number }) {
  const [elapsed, setElapsed] = useState(() => fmtTime((Date.now() - start) / 1000));
  useEffect(() => {
    const tick = () => setElapsed(fmtTime((Date.now() - start) / 1000));

    tick();
    const handle = setInterval(tick, 1000);

    return () => clearInterval(handle);
  }, [start]);
  return (
    <span className="timer inline-flex shrink-0 items-center gap-1 rounded-md bg-surface-alt px-2 py-1.5 text-xs font-semibold tabular-nums sm:text-sm">
      <Icon name="clock" />
      <span id="timer">{elapsed}</span>
    </span>
  );
}

export function ExamRun({
  cert,
  bank,
  session: s,
  update,
  onSubmit,
  pending,
}: {
  cert: Certificate;
  bank: ReadableQuestionBank;
  session: ExamRunSession;
  update: (action: SessionAction<ExamSession>) => boolean;
  onSubmit: () => void;
  pending: boolean;
}) {
  const { t } = useUiTranslation();
  const [preferredLanguage] = useQuestionLanguage();
  const language = s.language ?? preferredLanguage;
  const [confirm, setConfirm] = useState(false);
  const mobile = useSyncExternalStore(subscribeMobile, isMobile, () => false);
  const { mapOpen, setMapOpen, card, go, select } = useQuestionNavigation(bank, update);
  const id = s.ids[s.idx],
    n = s.ids.length;
  const { question: rawQuestion, error, retry } = useQuestionReader(bank, id, false, language);
  const q = rawQuestion ? displayedQuestion(rawQuestion, s) : null;
  const selected = exSel(s, id);
  const flagged = s.flagged ?? [];
  const marked = flagged.includes(id);
  const { items, answered, partial, left } = examProgress(bank, s);
  const nextUnanswered = items.findIndex((item, index) => index !== s.idx && item.cls !== 'done');
  const nextFlagged = items.findIndex((item, index) => index !== s.idx && item.flagged);

  function toggleFlag() {
    update((state) => {
      if (state.phase !== 'run') return null;
      return produce(state, (draft) => {
        const flags = (draft.flagged ??= []);
        const index = flags.indexOf(id);
        if (index < 0) flags.push(id);
        else flags.splice(index, 1);
      });
    });
  }

  function clearAnswer() {
    update((state) => {
      if (state.phase !== 'run') return null;
      return produce(state, (draft) => {
        delete draft.ans[id];
      });
    });
  }

  useKeyboard(
    (e) => {
      if (e.key === 'ArrowRight') go(s.idx + 1);
      else if (e.key === 'ArrowLeft') go(s.idx - 1);
      else if (/^[1-9]$/.test(e.key) && q?.o[+e.key - 1]) select(q.o[+e.key - 1].k);
    },
    pending || confirm || (mobile && mapOpen),
  );
  const navigator = (
    <QuestionMap
      items={items}
      current={s.idx}
      onGo={(index) => {
        setMapOpen(false);
        go(index);
      }}
      mode="run"
      open={mapOpen}
      setOpen={setMapOpen}
      drawer={mobile}
    />
  );

  return (
    <QuestionDrawer
      open={mobile && mapOpen}
      onOpenChange={setMapOpen}
    >
      <div aria-busy={pending}>
        {pending && (
          <p
            role="status"
            className="sr-only"
          >
            {t('exam.grading')}
          </p>
        )}
        <div
          inert={pending}
          className="min-h-screen max-[760px]:bg-workspace"
          style={{ '--accent': cert.accent } as CSSProperties}
        >
          <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-card/95 backdrop-blur-[10px] max-[760px]:bg-workspace-tint">
            <div className="mx-auto flex max-w-[1760px] items-center gap-2 px-3 py-1.5 min-[1800px]:max-w-[1840px] sm:gap-3 sm:px-6">
              <Link
                id="btn-home"
                to="/"
                aria-label={t('common.backToCerts')}
                className="grid size-11 shrink-0 place-items-center rounded-lg border border-muted text-foreground sm:size-9"
              >
                <Icon name="back" />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">
                  {cert.code} · {t('exam.mock')}
                </p>
                <p className="hidden truncate text-xs text-muted-foreground sm:block">
                  {cert.name}
                </p>
              </div>
              <div className="hidden gap-1 rounded-lg bg-secondary p-1 sm:flex">
                {['learn', 'exam'].map((mode) => (
                  <Link
                    key={mode}
                    to="/$cert/$mode/"
                    params={{ cert: cert.id, mode }}
                    data-mode={mode}
                    aria-current={mode === 'exam' ? 'page' : undefined}
                    className={segmentClass(mode === 'exam')}
                  >
                    {mode === 'learn' ? t('common.learn') : t('common.exam')}
                  </Link>
                ))}
              </div>
              <Timer start={s.start} />
              <Button
                variant="default"
                className="min-h-11 px-3 font-semibold sm:min-h-9"
                id="btn-submit"
                disabled={pending}
                onClick={() => setConfirm(true)}
              >
                {pending ? t('exam.grading') : t('exam.submit')}
              </Button>
            </div>
            <div className="mx-auto flex max-w-[1760px] items-center gap-2 px-3 pb-1.5 text-xs min-[1800px]:max-w-[1840px] sm:gap-3 sm:px-6">
              <div className="grid min-w-0 flex-1 gap-1">
                <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs tabular-nums">
                  <span className="font-semibold">
                    {t('exam.progress', { answered, total: n })}
                  </span>
                  <span className="text-muted-foreground">
                    {t('exam.remaining', { count: left })}
                  </span>
                </div>
                <Progress value={(answered / n) * 100} />
              </div>
              <Button
                id="btn-flag"
                variant="outline"
                aria-label={marked ? t('exam.unflag') : t('common.flag')}
                title={marked ? t('exam.unflag') : t('common.flag')}
                size="icon"
                aria-pressed={marked}
                onClick={toggleFlag}
                className={
                  marked
                    ? 'size-11 border-warn bg-warn text-warn-foreground hover:bg-warn hover:text-warn-foreground sm:size-9'
                    : 'size-11 border-muted text-foreground sm:size-9'
                }
              >
                <Bookmark className={marked ? 'size-4 fill-current' : 'size-4'} />
              </Button>
              <Button
                id="btn-clear-answer"
                variant="outline"
                size="icon"
                aria-label={t('exam.clearSelection')}
                title={t('exam.clearSelection')}
                className="size-11 border-muted text-foreground disabled:bg-secondary disabled:text-gray-ink disabled:opacity-100 sm:size-9"
                disabled={!selected.length}
                onClick={clearAnswer}
              >
                <Eraser className="size-4" />
              </Button>
            </div>
          </header>
          <div className="mx-auto grid max-w-[1760px] grid-cols-1 items-start gap-4 px-3 py-4 max-[760px]:gap-2 max-[760px]:px-4 max-[760px]:py-3 min-[901px]:grid-cols-[200px_minmax(0,1fr)] min-[901px]:gap-4 min-[901px]:p-4 min-[1536px]:grid-cols-[240px_minmax(0,1fr)_260px] min-[1536px]:gap-6 min-[1536px]:p-6 min-[1800px]:max-w-[1840px] min-[1800px]:grid-cols-[320px_minmax(0,1fr)_280px] min-[901px]:[&>.side]:top-[108px] min-[901px]:[&>.side]:max-h-[calc(100dvh_-_128px)]">
            {!mobile && navigator}
            <main
              className="mx-auto w-full max-w-[1120px] min-w-0 pb-24 min-[901px]:pb-0 min-[1800px]:max-w-[1240px]"
              id="main-slot"
            >
              {q ? (
                <Card
                  ref={card}
                  className="panel qcard min-w-0 scroll-mt-32 rounded-2xl p-4 max-[760px]:rounded-xl max-[760px]:p-3 max-[760px]:shadow-none min-[1536px]:p-6"
                >
                  <QuestionCard
                    question={q}
                    number={s.idx + 1}
                    selected={selected}
                    mode="exam"
                    onSelect={select}
                  />
                  {q.m > 1 && (
                    <p
                      className="mt-2 text-xs text-muted-foreground tabular-nums"
                      role="status"
                    >
                      {t('exam.selectedCount', { selected: selected.length, total: q.m })}
                    </p>
                  )}
                </Card>
              ) : (
                <QuestionLoadError
                  retry={retry}
                  loading={!error}
                />
              )}
              <nav
                aria-label={t('exam.navigate')}
                className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 items-center gap-2 border-t border-border bg-card px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] min-[901px]:sticky min-[901px]:mt-2 min-[901px]:grid-cols-2 min-[901px]:rounded-xl min-[901px]:border min-[901px]:p-2 [&>button:disabled]:border-muted [&>button:disabled]:bg-secondary [&>button:disabled]:text-gray-ink [&>button:disabled]:opacity-100"
              >
                <Button
                  variant="outline"
                  className="btn min-h-11 border-muted bg-card px-2 font-semibold"
                  id="btn-prev"
                  disabled={s.idx === 0}
                  onClick={() => go(s.idx - 1)}
                >
                  <Icon name="arrowL" />
                  {t('exam.previousShort')}
                </Button>
                <DrawerTrigger
                  render={
                    <Button
                      variant="outline"
                      id="exam-map-open"
                      className="min-h-11 border-muted px-2 min-[901px]:hidden"
                    >
                      <LayoutGrid className="size-4" />
                      {s.idx + 1}/{n}
                    </Button>
                  }
                />
                <Button
                  variant="default"
                  className="min-h-11 px-2 font-semibold"
                  id="btn-next"
                  disabled={s.idx === n - 1}
                  onClick={() => go(s.idx + 1)}
                >
                  {t('exam.nextShort')} <Icon name="arrowR" />
                </Button>
              </nav>
            </main>
            <aside
              id="exam-desktop-overview"
              aria-label={t('exam.overview')}
              className="sticky top-[108px] hidden max-h-[calc(100dvh-128px)] min-w-0 gap-4 overflow-x-hidden overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-sm min-[1536px]:grid"
            >
              <div>
                <h2 className="text-sm font-semibold">{t('exam.overview')}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{t('exam.liveProgress')}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-primary-soft p-3">
                  <p className="text-xl font-bold text-primary tabular-nums">{answered}</p>
                  <p className="text-xs text-muted-foreground">{t('common.answered')}</p>
                </div>
                <div className="rounded-lg bg-secondary p-3">
                  <p className="text-xl font-bold tabular-nums">{left}</p>
                  <p className="text-xs text-muted-foreground">{t('exam.incomplete')}</p>
                </div>
                <div className="col-span-2 flex items-center justify-between rounded-lg bg-warn-soft p-3">
                  <span className="text-sm font-medium text-warn">{t('exam.flagged')}</span>
                  <span className="font-bold text-warn tabular-nums">{flagged.length}</span>
                </div>
              </div>
              <Progress value={(answered / n) * 100} />
              <div className="grid gap-2 border-t border-border pt-4">
                <Button
                  variant="outline"
                  disabled={nextUnanswered < 0}
                  onClick={() => go(nextUnanswered)}
                >
                  {t('exam.jumpUnanswered')}
                </Button>
                <Button
                  variant="outline"
                  disabled={nextFlagged < 0}
                  onClick={() => go(nextFlagged)}
                >
                  {t('exam.jumpFlagged')}
                </Button>
              </div>
              <div className="grid gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
                <h3 className="font-semibold text-foreground">{t('exam.shortcuts')}</h3>
                <div className="flex justify-between gap-2">
                  <span>{t('exam.selectAnswer')}</span>
                  <kbd className="rounded border border-border px-2">1–9</kbd>
                </div>
                <div className="flex justify-between gap-2">
                  <span>{t('exam.changeQuestion')}</span>
                  <kbd className="rounded border border-border px-2">← →</kbd>
                </div>
              </div>
            </aside>
          </div>
          {mobile && (
            <DrawerContent
              aria-describedby={undefined}
              showCloseButton={false}
            >
              <div className="mb-2 flex items-center justify-between gap-2 px-2">
                <DrawerTitle className="font-semibold">{t('exam.navigation')}</DrawerTitle>
                <DrawerClose
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      aria-label={t('exam.closeQuestions')}
                    >
                      <X className="size-5" />
                    </Button>
                  }
                />
              </div>
              <div className="mb-2 grid grid-cols-2 gap-2 px-2">
                <Button
                  variant="outline"
                  disabled={nextUnanswered < 0}
                  onClick={() => {
                    setMapOpen(false);
                    go(nextUnanswered);
                  }}
                >
                  {t('exam.filterCount', { label: t('exam.incomplete'), count: left })}
                </Button>
                <Button
                  variant="outline"
                  disabled={nextFlagged < 0}
                  onClick={() => {
                    setMapOpen(false);
                    go(nextFlagged);
                  }}
                >
                  {t('exam.filterCount', { label: t('common.flag'), count: flagged.length })}
                </Button>
              </div>
              {mapOpen && navigator}
            </DrawerContent>
          )}
          {confirm && (
            <ConfirmDialog
              title={t('exam.confirmSubmit')}
              confirmLabel={t('exam.submit')}
              cancelLabel={t('exam.keepGoing')}
              onCancel={() => setConfirm(false)}
              onConfirm={() => {
                setConfirm(false);
                onSubmit();
              }}
            >
              {left ? (
                <>{t('exam.submitIncomplete', { left, blank: left - partial, partial })}</>
              ) : (
                <>{t('exam.submitComplete', { count: n })}</>
              )}
              <br />
              {t('exam.sure')}
            </ConfirmDialog>
          )}
        </div>
      </div>
    </QuestionDrawer>
  );
}
