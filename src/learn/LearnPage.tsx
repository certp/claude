import type { CSSProperties } from 'react';

import type { Certificate, ReadableQuestionBank, LearnSession } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import type { SessionStore } from '#/core/session-store.ts';
import { learnLayoutClass, practiceMainClass } from '#/practice/classes.ts';
import { QuestionMap } from '#/practice/QuestionMap.tsx';
import { Topbar } from '#/practice/Topbar.tsx';
import { ConfirmDialog } from '#/ui/ConfirmDialog.tsx';

import { selectedDomains, selectedMemoryFilters } from './learn-session';
import { LearnFilterDialog } from './LearnFilterDialog';
import { LearnQuestionPanel } from './LearnQuestionPanel';
import { LearnQuickActions } from './LearnQuickActions';
import { LearnSettings } from './LearnSettings';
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
    pending,
    items,
    confirmReset,
    setConfirmReset,
    mapOpen,
    setMapOpen,
    go,
    applyFilters,
    reset,
  } = model;

  return (
    <div aria-busy={pending}>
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
          actions={<LearnQuickActions model={model} />}
        >
          <LearnSettings model={model} />
        </Topbar>
        <div
          className={learnLayoutClass}
          style={{ '--accent': cert.accent } as CSSProperties}
        >
          <QuestionMap
            items={items}
            current={s.idx}
            onGo={go}
            open={mapOpen}
            setOpen={setMapOpen}
            header={
              <LearnFilterDialog
                bank={bank}
                domains={selectedDomains(bank, s)}
                memoryFilters={selectedMemoryFilters(s)}
                deadline={s.examDeadline}
                onApply={applyFilters}
              />
            }
          />
          <main
            className={
              practiceMainClass +
              ' mx-auto w-full max-w-[1240px] min-[901px]:gap-2 min-[1800px]:max-w-[1440px]'
            }
          >
            <div
              className={practiceMainClass + ' min-[901px]:gap-2'}
              id="main-slot"
            >
              <LearnQuestionPanel
                cert={cert}
                bank={bank}
                model={model}
              />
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
