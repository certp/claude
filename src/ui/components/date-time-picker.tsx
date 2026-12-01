import type { Locale } from 'date-fns';
import { vi } from 'date-fns/locale';
import { useEffect, useRef } from 'react';

import { cn } from '../utils';
import { Button } from './button';
import { Calendar } from './calendar';

function TimeColumn({
  label,
  count,
  value,
  onChange,
}: {
  label: string;
  count: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = list.current;
    const selected = container?.children[value];
    if (container && selected instanceof HTMLElement) {
      container.scrollTop +=
        selected.getBoundingClientRect().top - container.getBoundingClientRect().top;
    }
  }, [value]);

  return (
    <div className="grid min-w-0 gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">
        {label}: {String(value).padStart(2, '0')}
      </span>
      <div
        ref={list}
        role="group"
        aria-label={label}
        className="grid max-h-28 gap-1 overflow-y-auto overscroll-contain rounded-md border border-border p-1"
      >
        {Array.from({ length: count }, (_, index) => (
          <Button
            key={index}
            type="button"
            size="sm"
            variant={value === index ? 'default' : 'ghost'}
            aria-pressed={value === index}
            aria-label={label + ' ' + String(index).padStart(2, '0')}
            className="min-h-8 w-full tabular-nums"
            onClick={() => onChange(index)}
          >
            {String(index).padStart(2, '0')}
          </Button>
        ))}
      </div>
    </div>
  );
}

export type DateTimeValue = { date: Date; hour: number; minute: number };

export function DateTimePicker({
  value,
  min,
  locale = vi,
  className,
  onValueChange,
}: {
  value: DateTimeValue;
  min: Date;
  locale?: Locale;
  className?: string;
  onValueChange: (value: DateTimeValue) => void;
}) {
  const { date, hour, minute } = value;
  return (
    <div
      data-slot="date-time-picker"
      className={cn('grid min-w-0 gap-3', className)}
    >
      <Calendar
        mode="single"
        required
        selected={date}
        defaultMonth={date}
        startMonth={min}
        disabled={{ before: min }}
        locale={locale}
        onSelect={(date) => onValueChange({ ...value, date })}
      />
      <div className="grid grid-cols-2 gap-2">
        <TimeColumn
          label="Giờ"
          count={24}
          value={hour}
          onChange={(hour) => onValueChange({ ...value, hour })}
        />
        <TimeColumn
          label="Phút"
          count={60}
          value={minute}
          onChange={(minute) => onValueChange({ ...value, minute })}
        />
      </div>
    </div>
  );
}
