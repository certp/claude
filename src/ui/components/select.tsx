import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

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
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const selected = options.findIndex((option) => option.value === value);

  useEffect(() => {
    if (!open) return;

    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }

    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    setOpen(false);
    onValueChange(option.value);
    trigger.current?.focus();
  }

  function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const { key } = event;
    if (key === 'Tab') {
      setOpen(false);
      return;
    }
    if (key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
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
    <div
      ref={root}
      className="relative grid min-w-0 gap-1.5"
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpen(false);
      }}
    >
      <span
        id={id + '-label'}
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
        aria-haspopup="listbox"
        aria-controls={id + '-options'}
        aria-activedescendant={open ? id + '-option-' + active : undefined}
        className="flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-left text-sm shadow-xs transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-9"
        onClick={() => {
          setActive(Math.max(selected, 0));
          setOpen(!open);
        }}
        onKeyDown={keyboard}
      >
        <span className="min-w-0 flex-1 truncate">{options[selected]?.label ?? label}</span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          ref={list}
          id={id + '-options'}
          role="listbox"
          aria-labelledby={id + '-label'}
          className="max-h-56 overflow-y-auto overscroll-contain rounded-lg border border-border bg-card p-1 shadow-md"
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
                active === index ? 'bg-secondary text-foreground' : 'hover:bg-secondary',
              )}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(index)}
            >
              <span className="min-w-0 flex-1">{option.label}</span>
              {selected === index && (
                <Check
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
