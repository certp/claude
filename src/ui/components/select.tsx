import { Check, ChevronDown, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

import { cn } from '../utils';

type SelectOption = { value: string; label: string };

export function Select({
  id,
  label,
  value,
  options,
  onValueChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly SelectOption[];
  onValueChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const selected = options.findIndex((option) => option.value === value);

  useLayoutEffect(() => {
    const popup = dialog.current;
    if (!open || !popup) return;

    popup.showModal();
    list.current?.focus({ preventScroll: true });
    return () => {
      if (popup.open) popup.close();
    };
  }, [open]);

  function dismiss() {
    dialog.current?.close();
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    const popup = list.current;
    const option = popup?.children[active];
    if (!open || !popup || !(option instanceof HTMLElement)) return;

    const listBounds = popup.getBoundingClientRect();
    const optionBounds = option.getBoundingClientRect();
    if (optionBounds.top < listBounds.top + 4)
      popup.scrollTop += optionBounds.top - listBounds.top - 4;
    else if (optionBounds.bottom > listBounds.bottom - 4)
      popup.scrollTop += optionBounds.bottom - listBounds.bottom + 4;
  }, [active, open]);

  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    dismiss();
    onValueChange(option.value);
  }

  function keyboard(event: KeyboardEvent<HTMLElement>) {
    const { key } = event;
    if (key === 'Tab') return;
    if (key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      dismiss();
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(true);
      setActive(
        key === 'Home'
          ? 0
          : key === 'End'
            ? options.length - 1
            : !open
              ? Math.max(selected, 0)
              : (active + (key === 'ArrowDown' ? 1 : -1) + options.length) % options.length,
      );
      return;
    }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      if (open) choose(active);
      else {
        setActive(Math.max(selected, 0));
        setOpen(true);
      }
      return;
    }
    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const index = options.findIndex((option) =>
        option.label.toLocaleLowerCase().startsWith(key.toLocaleLowerCase()),
      );
      if (index >= 0) {
        event.preventDefault();
        setActive(index);
        setOpen(true);
      }
    }
  }

  return (
    <div className="relative grid min-w-0 gap-1.5">
      <span
        id={id + '-label'}
        data-select-label
        className="text-xs font-medium text-muted-foreground"
      >
        {label}
      </span>
      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-labelledby={id + '-label'}
        aria-expanded={open}
        title={label + ': ' + (options[selected]?.label ?? label)}
        aria-haspopup="dialog"
        aria-controls={open ? id + '-popup' : undefined}
        className="flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-left text-sm shadow-xs transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/40 aria-expanded:border-primary aria-expanded:bg-primary-soft aria-expanded:ring-1 aria-expanded:ring-primary sm:min-h-9"
        onClick={() => {
          setActive(Math.max(selected, 0));
          setOpen(!open);
        }}
        onKeyDown={keyboard}
      >
        <span className="min-w-0 flex-1 truncate">{options[selected]?.label ?? label}</span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180 text-primary',
          )}
          aria-hidden="true"
        />
      </button>
      {open && (
        <dialog
          ref={dialog}
          id={id + '-popup'}
          data-select-popup
          aria-label={label}
          onCancel={(event) => {
            event.preventDefault();
            event.stopPropagation();
            dismiss();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) dismiss();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              dismiss();
            }
          }}
          className="fixed inset-0 m-auto h-fit max-h-[calc(100dvh_-_32px)] w-[calc(100%_-_32px)] max-w-[440px] overflow-hidden rounded-xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/35"
        >
          <div className="grid max-h-[calc(100dvh_-_34px)] min-h-0 grid-rows-[auto_minmax(0,1fr)]">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <h2 className="text-base font-semibold">{label}</h2>
              <button
                type="button"
                aria-label="Đóng lựa chọn"
                className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-secondary sm:size-9"
                onClick={dismiss}
              >
                <X
                  className="size-5"
                  aria-hidden="true"
                />
              </button>
            </div>
            <div
              ref={list}
              id={id + '-options'}
              role="listbox"
              tabIndex={0}
              aria-label={label}
              aria-activedescendant={id + '-option-' + active}
              onKeyDown={keyboard}
              className="max-h-[min(420px,65dvh)] min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain p-2 outline-none"
            >
              {options.map((option, index) => (
                <button
                  key={option.value}
                  type="button"
                  id={id + '-option-' + index}
                  role="option"
                  aria-selected={selected === index}
                  tabIndex={-1}
                  className={cn(
                    'flex min-h-11 w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm leading-snug sm:min-h-8',
                    selected === index
                      ? 'bg-primary-soft font-semibold text-primary'
                      : 'hover:bg-secondary',
                    active === index && 'ring-1 ring-primary ring-inset',
                  )}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') setActive(index);
                  }}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(index)}
                >
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option.label}</span>
                  {selected === index && (
                    <Check
                      className="size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
