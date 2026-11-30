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
  onApply,
}: {
  bank: QuestionBank;
  domains: string[];
  memoryFilters: string[];
  onApply: (domains: string[], memoryFilters: string[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draftDomains, setDraftDomains] = useState<string[]>([]);
  const [draftMemory, setDraftMemory] = useState<string[]>([]);
  const domainOptions = topicOptions(bank).filter((option) => option.value);
  const memoryOptions = useMemoryFilterOptions(bank, draftDomains).filter((option) => option.value !== 'all');
  const domainSummary = domains.length === 1
    ? (domainOptions.find((option) => option.value === domains[0])?.label ?? '1 domain')
    : domains.length ? domains.length + ' domain' : 'Tất cả domain';
  const memorySummary = memoryFilters.length === 1
    ? MEMORY_LABELS[memoryFilterValue(memoryFilters[0])]
    : memoryFilters.length ? memoryFilters.length + ' mức ghi nhớ' : 'Tất cả mức ghi nhớ';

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
        <ListFilter className="size-4 shrink-0" aria-hidden="true" />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="truncate">{domains.length || memoryFilters.length ? domainSummary : 'Tất cả câu hỏi'}</span>
          {(domains.length > 0 || memoryFilters.length > 0) && (
            <span className="truncate text-xs font-normal text-muted-foreground">{memorySummary}</span>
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
            <h2 id="learn-filter-title" className="text-base font-semibold">Lọc câu hỏi</h2>
            <Button variant="ghost" size="icon" aria-label="Đóng bộ lọc" onClick={close}>
              <X className="size-5" aria-hidden="true" />
            </Button>
          </div>
          <div className="grid min-h-0 gap-4 overflow-y-auto overscroll-contain p-4 sm:grid-cols-2">
            <fieldset className="grid min-w-0 content-start gap-2">
              <legend className="mb-2 text-sm font-semibold">Domain</legend>
              {domainOptions.map((option) => (
                <label key={option.value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border p-2 text-sm has-checked:border-primary has-checked:bg-primary-soft">
                  <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={draftDomains.includes(option.value)} onChange={() => setDraftDomains(toggle(draftDomains, option.value))} />
                  <span className="min-w-0 break-words">{option.label}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="grid min-w-0 content-start gap-2">
              <legend className="mb-2 text-sm font-semibold">Mức độ ghi nhớ</legend>
              {memoryOptions.map((option) => (
                <label key={option.value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border p-2 text-sm has-checked:border-primary has-checked:bg-primary-soft">
                  <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={draftMemory.includes(option.value)} onChange={() => setDraftMemory(toggle(draftMemory, option.value))} />
                  <span className="min-w-0 break-words">{option.label}</span>
                </label>
              ))}
            </fieldset>
            <p className="text-xs text-muted-foreground sm:col-span-2">Không chọn mục nào tương đương chọn tất cả trong nhóm đó.</p>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border p-4">
            <Button variant="outline" onClick={() => {
              setDraftDomains([]);
              setDraftMemory([]);
            }}>Xóa bộ lọc</Button>
            <Button onClick={() => {
              if (JSON.stringify([...domains].sort()) !== JSON.stringify([...draftDomains].sort()) ||
                  JSON.stringify([...memoryFilters].sort()) !== JSON.stringify([...draftMemory].sort()))
                onApply(draftDomains, draftMemory);
              close();
            }}>Áp dụng</Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
