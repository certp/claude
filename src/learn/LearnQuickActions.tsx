import { Eye, EyeOff, RefreshCw, Shuffle } from 'lucide-react';

import { useUiTranslation } from '#/core/i18n.ts';
import { hasPriorityFilter } from '#/memory/memory-view.ts';
import { Button } from '#/ui/components/button.tsx';

import { selectedMemoryFilters } from './learn-session';
import type { useLearnSession } from './useLearnSession';

type LearnModel = ReturnType<typeof useLearnSession>;

export function LearnQuickActions({ model }: { model: LearnModel }) {
  const { t } = useUiTranslation();
  const { s, reveal, setReveal, reorder, setConfirmReset, reset } = model;
  const priorityOrder = hasPriorityFilter(selectedMemoryFilters(s));

  return (
    <>
      <Button
        variant="outline"
        className="min-h-11 flex-1 px-2 sm:min-h-9 sm:flex-none"
        id="btn-reshuffle"
        aria-label={priorityOrder ? t('learn.shuffleAnswers') : t('learn.shuffle')}
        title={priorityOrder ? t('learn.shuffleAnswersHelp') : t('learn.shuffleHelp')}
        onClick={() => reorder(true, {}, true)}
      >
        <Shuffle
          className="size-4"
          aria-hidden="true"
        />
        <span className="max-[399px]:sr-only">
          {priorityOrder ? t('learn.shuffleAnswers') : t('learn.shuffle')}
        </span>
      </Button>
      <Button
        variant={reveal ? 'default' : 'outline'}
        className="min-h-11 flex-1 px-2 sm:min-h-9 sm:flex-none"
        id="btn-reveal"
        aria-pressed={reveal}
        aria-label={reveal ? t('learn.hideAnswers') : t('learn.showAnswers')}
        title={reveal ? t('learn.hideAnswers') : t('learn.showHelp')}
        onClick={() => {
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
        <span className="max-[399px]:sr-only">
          {reveal ? t('learn.hideAnswers') : t('learn.showAnswers')}
        </span>
      </Button>
      <Button
        variant="outline"
        className="min-h-11 flex-1 px-2 sm:min-h-9 sm:flex-none"
        id="btn-reset"
        aria-label={t('learn.newRound')}
        title={t('learn.newRoundHelp')}
        onClick={() => {
          if (Object.keys(s.checked).length || Object.keys(s.ans).length) setConfirmReset(true);
          else reset();
        }}
      >
        <RefreshCw
          className="size-4"
          aria-hidden="true"
        />
        <span className="max-[1023px]:sr-only">{t('learn.round')}</span>
      </Button>
    </>
  );
}
