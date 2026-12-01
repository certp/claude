import { vi } from 'date-fns/locale';
import { useEffect, useRef } from 'react';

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

export function DateTimePicker({
  date,
  hour,
  minute,
  minimum,
  onDateChange,
  onHourChange,
  onMinuteChange,
}: {
  date: Date;
  hour: number;
  minute: number;
  minimum: Date;
  onDateChange: (date: Date) => void;
  onHourChange: (hour: number) => void;
  onMinuteChange: (minute: number) => void;
}) {
  return (
    <div
      data-slot="date-time-picker"
      className="grid min-w-0 gap-3"
    >
      <Calendar
        mode="single"
        required
        selected={date}
        defaultMonth={date}
        startMonth={minimum}
        disabled={{ before: minimum }}
        locale={vi}
        onSelect={onDateChange}
      />
      <div className="grid grid-cols-2 gap-2">
        <TimeColumn
          label="Giờ"
          count={24}
          value={hour}
          onChange={onHourChange}
        />
        <TimeColumn
          label="Phút"
          count={60}
          value={minute}
          onChange={onMinuteChange}
        />
      </div>
    </div>
  );
}
