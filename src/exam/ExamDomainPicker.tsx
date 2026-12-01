import { Check, ChevronDown, X } from 'lucide-react';
import { useRef, useState } from 'react';

import { BLUEPRINTS } from '../catalog/certificates';
import type { QuestionBank } from '../catalog/types';
import { Button } from '../ui/components/button';
import { examPools } from './sampling';

export function ExamDomainPicker({
  bank,
  domains,
  onChange,
}: {
  bank: QuestionBank;
  domains: string[];
  onChange: (domains: string[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const pools = examPools(bank);
  const options = BLUEPRINTS[bank.cert].domains;
  const available = options.filter((option) => pools[option.id].length).map((option) => option.id);
  const all = domains.length === available.length && available.length > 0;
  const total = domains.reduce((sum, id) => sum + pools[id].length, 0);
  const draftTotal = draft.reduce((sum, id) => sum + pools[id].length, 0);

  function close() {
    dialog.current?.close();
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div
      id="exam-setup-domains"
      className="grid min-w-0 gap-1.5"
    >
      <span
        id="exam-domains-label"
        className="text-xs font-medium text-muted-foreground"
      >
        Domain thi
      </span>
      <Button
        ref={trigger}
        id="exam-domain-picker"
        variant="outline"
        className="min-h-11 w-full min-w-0 justify-between px-3 text-left sm:min-h-9"
        aria-labelledby="exam-domains-label exam-domains-summary"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="exam-domains-dialog"
        onClick={() => {
          setDraft([...domains]);
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        <span
          id="exam-domains-summary"
          className="min-w-0 truncate"
        >
          {all
            ? 'Tất cả domain'
            : domains.length
              ? domains.map((id) => id.toUpperCase()).join(', ')
              : 'Chưa chọn domain'}
          <span className="ml-1.5 text-xs font-normal text-muted-foreground"> · {total} câu</span>
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </Button>
      <dialog
        ref={dialog}
        id="exam-domains-dialog"
        data-settings-popup
        aria-labelledby="exam-domains-title"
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
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
            <h2
              id="exam-domains-title"
              className="text-base font-semibold"
            >
              Chọn domain thi
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Đóng chọn domain"
              onClick={close}
            >
              <X
                className="size-5"
                aria-hidden="true"
              />
            </Button>
          </div>
          <div className="grid min-h-0 gap-3 overflow-y-auto overscroll-contain p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p
                role="status"
                className="text-xs font-medium text-muted-foreground"
              >
                {draft.length}/{available.length} domain · {draftTotal} câu
              </p>
              <div className="flex gap-1">
                <Button
                  id="exam-select-all"
                  variant="ghost"
                  size="sm"
                  className="px-2 text-primary"
                  onClick={() => setDraft(available)}
                  disabled={draft.length === available.length}
                >
                  Chọn tất cả
                </Button>
                <Button
                  id="exam-clear-all"
                  variant="ghost"
                  size="sm"
                  className="px-2"
                  onClick={() => setDraft([])}
                  disabled={!draft.length}
                >
                  Bỏ chọn
                </Button>
              </div>
            </div>
            <div
              role="group"
              aria-label="Các domain"
              className="flex flex-wrap gap-2"
            >
              {options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  data-exam-domain={option.id}
                  aria-pressed={draft.includes(option.id)}
                  disabled={!pools[option.id].length}
                  onClick={() =>
                    setDraft((current) =>
                      current.includes(option.id)
                        ? current.filter((id) => id !== option.id)
                        : [...current, option.id],
                    )
                  }
                  className="group inline-flex min-h-11 max-w-full cursor-pointer flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-border bg-card px-3 py-2 text-left text-sm font-medium transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-secondary disabled:text-gray-ink aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                >
                  <Check
                    aria-hidden="true"
                    className="size-3.5 shrink-0 opacity-0 group-aria-pressed:opacity-100"
                  />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    {option.id.toUpperCase()} · {option.vi}
                  </span>
                  <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs text-gray-ink tabular-nums group-aria-pressed:bg-primary-foreground/20 group-aria-pressed:text-primary-foreground">
                    {pools[option.id].length} câu · {option.weight}%
                  </span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Tỷ lệ % là trọng số domain trong đề thi.</p>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border p-3 sm:p-4">
            <Button
              variant="outline"
              onClick={close}
            >
              Hủy
            </Button>
            <Button
              onClick={() => {
                onChange(draft);
                close();
              }}
            >
              Áp dụng
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
