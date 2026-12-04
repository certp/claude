import { Eye, EyeOff, ListOrdered, RefreshCw, Shuffle } from 'lucide-react';

import { useUiTranslation } from '#/core/i18n.ts';
import { useUiLanguage } from '#/core/useLanguagePreference.ts';
import { hasPriorityFilter } from '#/memory/memory-view.ts';
import { LanguageSelect } from '#/practice/question/LanguageSelect.tsx';
import { Button } from '#/ui/components/button.tsx';
import { ToggleGroup, ToggleGroupItem } from '#/ui/components/toggle-group.tsx';

import { selectedMemoryFilters } from './learn-session';
import type { useLearnSession } from './useLearnSession';

type LearnModel = ReturnType<typeof useLearnSession>;

export function LearnQuickActions({
  model,
  onAction,
}: {
  model: LearnModel;
  onAction?: () => void;
}) {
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

export function LearnSettings({ model }: { model: LearnModel }) {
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
