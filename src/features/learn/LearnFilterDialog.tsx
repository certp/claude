import { ChevronDown, ListFilter, X } from 'lucide-react';
import { useState } from 'react';

import { topicOptions } from '#/catalog/selectors.ts';
import type { QuestionBank } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { MEMORY_LABELS, memoryFilterValue } from '#/memory/ledger.ts';
import { useMemoryFilterOptions } from '#/memory/useMemory.ts';
import { Button } from '#/ui/components/button.tsx';
import {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '#/ui/components/dialog.tsx';
import { ToggleGroup, ToggleGroupItem } from '#/ui/components/toggle-group.tsx';

function toggle(values: string[], value: string) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

export function LearnFilterDialog({
  bank,
  domains,
  memoryFilters,
  deadline,
  onApply,
}: {
  bank: QuestionBank;
  domains: string[];
  memoryFilters: string[];
  deadline?: number;
  onApply: (domains: string[], memoryFilters: string[]) => void;
}) {
  const { t } = useUiTranslation();
  const [open, setOpen] = useState(false);
  const [draftDomains, setDraftDomains] = useState<string[]>([]);
  const [draftMemory, setDraftMemory] = useState<string[]>([]);
  const domainOptions = topicOptions(bank)
    .filter((option) => option.value)
    .map((option) => ({
      value: option.value,
      label:
        option.value === 'review'
          ? t(option.labelKey)
          : `${option.value.toUpperCase()} · ${t(option.labelKey)}`,
      count: option.count,
    }));
  const memoryOptions = useMemoryFilterOptions(bank, draftDomains, deadline).filter(
    (option) => option.value !== 'all',
  );
  const domainSummary =
    domains.length === 1
      ? (domainOptions.find((option) => option.value === domains[0])?.label ??
        t('learn.domainCount', { count: 1 }))
      : domains.length
        ? t('learn.domainCount', { count: domains.length })
        : t('learn.allDomains');
  const memorySummary =
    memoryFilters.length === 1
      ? t(MEMORY_LABELS[memoryFilterValue(memoryFilters[0])])
      : memoryFilters.length
        ? t('learn.memoryCount', { count: memoryFilters.length })
        : t('learn.allMemory');

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraftDomains([...domains]);
          setDraftMemory([...memoryFilters]);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button
            id="learn-filter"
            aria-controls="learn-filter-dialog"
            variant="outline"
            data-active={domains.length > 0 || memoryFilters.length > 0}
            className="h-auto min-h-11 w-full min-w-0 justify-start gap-1.5 px-2 py-2 text-left data-[active=true]:border-primary/50 data-[active=true]:bg-primary-soft data-[active=true]:text-primary max-lg:bg-card max-md:text-xs"
            aria-label={t('learn.filter')}
          >
            <ListFilter
              className="size-4 shrink-0"
              aria-hidden="true"
            />
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="truncate">
                {domains.length || memoryFilters.length ? domainSummary : t('learn.allQuestions')}
              </span>
              {(domains.length > 0 || memoryFilters.length > 0) && (
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {memorySummary}
                </span>
              )}
            </span>
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </Button>
        }
      />
      <DialogContent
        id="learn-filter-dialog"
        aria-describedby={undefined}
        showCloseButton={false}
        className="max-w-[640px] gap-0 overflow-hidden rounded-2xl p-0"
      >
        <div className="grid max-h-[calc(100dvh_-_34px)] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <DialogTitle className="text-base font-semibold">{t('learn.filter')}</DialogTitle>
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('learn.closeFilter')}
                >
                  <X
                    className="size-5"
                    aria-hidden="true"
                  />
                </Button>
              }
            />
          </div>
          <div className="grid min-h-0 gap-5 overflow-y-auto overscroll-contain p-4">
            <FilterTags
              title="Domain"
              options={domainOptions}
              selected={draftDomains}
              onToggle={(value) => setDraftDomains(toggle(draftDomains, value))}
            />
            <FilterTags
              title={t('learn.memoryLevel')}
              options={memoryOptions.filter((option) =>
                ['new', 'weak', 'learning', 'stale', 'good'].includes(option.value),
              )}
              selected={draftMemory}
              onToggle={(value) => setDraftMemory(toggle(draftMemory, value))}
            />
            <FilterTags
              title={t('learn.reviewFilters')}
              options={memoryOptions.filter(
                (option) =>
                  ['focus', 'due', 'exam-risk', 'ever-wrong'].includes(option.value) ||
                  (['wrong', 'forgotten'].includes(option.value) &&
                    draftMemory.includes(option.value)),
              )}
              selected={draftMemory}
              onToggle={(value) => setDraftMemory(toggle(draftMemory, value))}
            />
            <p className="text-xs text-muted-foreground">{t('learn.filterHelp')}</p>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border p-4">
            <Button
              variant="outline"
              onClick={() => {
                setDraftDomains([]);
                setDraftMemory([]);
              }}
            >
              {t('learn.clearFilters')}
            </Button>
            <Button
              onClick={() => {
                if (
                  JSON.stringify([...domains].sort()) !==
                    JSON.stringify([...draftDomains].sort()) ||
                  JSON.stringify([...memoryFilters].sort()) !==
                    JSON.stringify([...draftMemory].sort())
                )
                  onApply(draftDomains, draftMemory);
                setOpen(false);
              }}
            >
              {t('learn.apply')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FilterTags({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: { value: string; label: string; count?: number }[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">{title}</legend>
      <ToggleGroup
        multiple
        value={selected.filter((value) => options.some((option) => option.value === value))}
        aria-label={title}
        className="flex flex-wrap gap-2"
        onValueChange={(values) => {
          const changed = options.find(
            (option) => values.includes(option.value) !== selected.includes(option.value),
          );
          if (changed) onToggle(changed.value);
        }}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            aria-label={
              option.count === undefined ? undefined : `${option.label} (${option.count})`
            }
            className="group inline-flex min-h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-left text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground sm:min-h-9"
          >
            <span className="min-w-0">{option.label}</span>
            {option.count !== undefined && (
              <span
                data-filter-count
                className="min-w-5 shrink-0 rounded-full bg-secondary px-1.5 py-0.5 text-center text-[11px] leading-none font-semibold text-muted-foreground tabular-nums group-aria-pressed:bg-primary-foreground/20 group-aria-pressed:text-primary-foreground"
                aria-hidden="true"
              >
                {option.count}
              </span>
            )}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </fieldset>
  );
}
