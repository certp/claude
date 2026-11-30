import { ListFilter, X } from 'lucide-react';
import { useRef, useState } from 'react';

import { topicOptions } from '../catalog/selectors';
import type { QuestionBank } from '../catalog/types';
import { MEMORY_LABELS, memoryFilterValue } from '../memory/ledger';
import { useMemoryFilterOptions } from '../memory/useMemory';
import { Button } from '../ui/components/button';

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
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draftDomains, setDraftDomains] = useState<string[]>([]);
  const [draftMemory, setDraftMemory] = useState<string[]>([]);
  const domainOptions = topicOptions(bank).filter((option) => option.value);
  const memoryOptions = useMemoryFilterOptions(bank, draftDomains, deadline).filter(
    (option) => option.value !== 'all',
  );
  const domainSummary =
    domains.length === 1
      ? (domainOptions.find((option) => option.value === domains[0])?.label ?? '1 domain')
      : domains.length
        ? domains.length + ' domain'
        : 'Tất cả domain';
  const memorySummary =
    memoryFilters.length === 1
      ? MEMORY_LABELS[memoryFilterValue(memoryFilters[0])]
      : memoryFilters.length
        ? memoryFilters.length + ' mức ghi nhớ'
        : 'Tất cả mức ghi nhớ';

  function close() {
    dialog.current?.close();
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <Button
        ref={trigger}
        id="learn-filter"
        variant="outline"
        className="h-auto min-h-11 w-full min-w-0 justify-start px-2 py-2 text-left"
        aria-label="Lọc câu hỏi"
        aria-haspopup="dialog"
        aria-controls="learn-filter-dialog"
        aria-expanded={open}
        onClick={() => {
          setDraftDomains([...domains]);
          setDraftMemory([...memoryFilters]);
          trigger.current?.focus({ preventScroll: true });
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        <ListFilter
          className="size-4 shrink-0"
          aria-hidden="true"
        />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="truncate">
            {domains.length || memoryFilters.length ? domainSummary : 'Tất cả câu hỏi'}
          </span>
          {(domains.length > 0 || memoryFilters.length > 0) && (
            <span className="truncate text-xs font-normal text-muted-foreground">
              {memorySummary}
            </span>
          )}
        </span>
      </Button>
      <dialog
        ref={dialog}
        id="learn-filter-dialog"
        data-settings-popup
        aria-labelledby="learn-filter-title"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="fixed inset-0 m-auto h-fit max-h-[calc(100dvh_-_32px)] w-[calc(100%_-_32px)] max-w-[640px] overflow-hidden rounded-2xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/40"
      >
        <div className="grid max-h-[calc(100dvh_-_34px)] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2
              id="learn-filter-title"
              className="text-base font-semibold"
            >
              Lọc câu hỏi
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Đóng bộ lọc"
              onClick={close}
            >
              <X
                className="size-5"
                aria-hidden="true"
              />
            </Button>
          </div>
          <div className="grid min-h-0 gap-5 overflow-y-auto overscroll-contain p-4">
            <FilterTags
              title="Domain"
              options={domainOptions}
              selected={draftDomains}
              onToggle={(value) => setDraftDomains(toggle(draftDomains, value))}
            />
            <FilterTags
              title="Mức độ ghi nhớ"
              options={memoryOptions.filter((option) =>
                ['new', 'weak', 'learning', 'stale', 'good'].includes(option.value),
              )}
              selected={draftMemory}
              onToggle={(value) => setDraftMemory(toggle(draftMemory, value))}
            />
            <FilterTags
              title="Bộ lọc ôn tập"
              options={memoryOptions.filter(
                (option) =>
                  ['focus', 'due', 'exam-risk', 'ever-wrong'].includes(option.value) ||
                  (['wrong', 'forgotten'].includes(option.value) &&
                    draftMemory.includes(option.value)),
              )}
              selected={draftMemory}
              onToggle={(value) => setDraftMemory(toggle(draftMemory, value))}
            />
            <p className="text-xs text-muted-foreground">
              Không chọn mục nào tương đương chọn tất cả trong nhóm đó.
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border p-4">
            <Button
              variant="outline"
              onClick={() => {
                setDraftDomains([]);
                setDraftMemory([]);
              }}
            >
              Xóa bộ lọc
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
                close();
              }}
            >
              Áp dụng
            </Button>
          </div>
        </div>
      </dialog>
    </>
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
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected.includes(option.value)}
            aria-label={
              option.count === undefined ? undefined : `${option.label} (${option.count})`
            }
            onClick={() => onToggle(option.value)}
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
          </button>
        ))}
      </div>
    </fieldset>
  );
}
