import { produce } from 'immer';
import type { CSSProperties } from 'react';
import React, { useState, useSyncExternalStore } from 'react';

import type {
  Certificate,
  ReadableQuestionBank,
  ExamRunSession,
  ExamSession,
} from '#/catalog/types.ts';
import { useQuestionReader } from '#/catalog/useQuestionReader.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { displayedQuestion } from '#/core/question-session.ts';
import type { SessionAction } from '#/core/session-store.ts';
import { useQuestionLanguage } from '#/core/useLanguagePreference.ts';
import { QuestionCard } from '#/practice/question/QuestionCard.tsx';
import { QuestionLoadError } from '#/practice/question/QuestionLoadError.tsx';
import { QuestionMap } from '#/practice/QuestionMap.tsx';
import { useKeyboard, useQuestionNavigation } from '#/practice/usePractice.ts';
import { Card } from '#/ui/components/card.tsx';
import { Sheet } from '#/ui/components/sheet.tsx';
import { ConfirmDialog } from '#/ui/ConfirmDialog.tsx';

import { examProgress, exSel } from './exam-session.ts';
import { ExamDesktopOverview } from './ExamDesktopOverview.tsx';
import { ExamNavigation } from './ExamNavigation.tsx';
import { ExamQuestionSheet } from './ExamQuestionSheet.tsx';
import { ExamRunHeader } from './ExamRunHeader.tsx';

const mobileQuery = '(max-width: 900px)';

function subscribeMobile(onChange: () => void) {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function isMobile() {
  return window.matchMedia(mobileQuery).matches;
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
      sheet={mobile}
    />
  );

  return (
    <Sheet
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
          className="min-h-screen"
          style={{ '--accent': cert.accent } as CSSProperties}
        >
          <ExamRunHeader
            cert={cert}
            start={s.start}
            pending={pending}
            answered={answered}
            n={n}
            left={left}
            marked={marked}
            canClear={selected.length > 0}
            toggleFlag={toggleFlag}
            clearAnswer={clearAnswer}
            onSubmit={() => setConfirm(true)}
          />
          <div className="mx-auto grid max-w-[1760px] grid-cols-1 items-start gap-4 px-3 py-4 min-[901px]:grid-cols-[200px_minmax(0,1fr)] min-[901px]:gap-4 min-[901px]:p-4 min-[1536px]:grid-cols-[240px_minmax(0,1fr)_260px] min-[1536px]:gap-6 min-[1536px]:p-6 min-[1800px]:max-w-[1840px] min-[1800px]:grid-cols-[320px_minmax(0,1fr)_280px] min-[901px]:[&>.side]:top-[108px] min-[901px]:[&>.side]:max-h-[calc(100dvh_-_128px)]">
            {!mobile && navigator}
            <main
              className="mx-auto w-full max-w-[1120px] min-w-0 pb-24 min-[901px]:pb-0 min-[1800px]:max-w-[1240px]"
              id="main-slot"
            >
              {q ? (
                <Card
                  ref={card}
                  className="panel qcard min-w-0 scroll-mt-32 rounded-2xl p-4 min-[1536px]:p-6"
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
              <ExamNavigation
                index={s.idx}
                n={n}
                go={go}
              />
            </main>
            <ExamDesktopOverview
              answered={answered}
              left={left}
              flaggedCount={flagged.length}
              n={n}
              nextUnanswered={nextUnanswered}
              nextFlagged={nextFlagged}
              go={go}
            />
          </div>
          {mobile && (
            <ExamQuestionSheet
              nextUnanswered={nextUnanswered}
              nextFlagged={nextFlagged}
              left={left}
              flaggedCount={flagged.length}
              go={go}
              close={() => setMapOpen(false)}
            >
              {mapOpen && navigator}
            </ExamQuestionSheet>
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
    </Sheet>
  );
}
