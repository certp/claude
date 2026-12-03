import type { Locale } from 'date-fns';
import { enUS, vi } from 'date-fns/locale';
import { useEffect, useRef } from 'react';

import { useUiTranslation } from '#/core/i18n.ts';
import { cn } from '#/ui/utils.ts';

import { Button } from './button';
import { Calendar } from './calendar';
import { ToggleGroup, ToggleGroupItem } from './toggle-group';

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
      <ToggleGroup
        ref={list}
        orientation="vertical"
        value={[String(value)]}
        onValueChange={(values) => {
          if (values[0] !== undefined) onChange(Number(values[0]));
        }}
        aria-label={label}
        className="grid max-h-28 gap-1 overflow-y-auto overscroll-contain rounded-md border border-border p-1"
      >
        {Array.from({ length: count }, (_, index) => (
          <ToggleGroupItem
            key={index}
            value={String(index)}
            render={
              <Button
                size="sm"
                variant={value === index ? 'default' : 'ghost'}
              />
            }
            aria-label={label + ' ' + String(index).padStart(2, '0')}
            className="min-h-8 w-full tabular-nums"
          >
            {String(index).padStart(2, '0')}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

export type DateTimeValue = { date: Date; hour: number; minute: number };

export function DateTimePicker({
  value,
  min,
  locale,
  className,
  onValueChange,
}: {
  value: DateTimeValue;
  min: Date;
  locale?: Locale;
  className?: string;
  onValueChange: (value: DateTimeValue) => void;
}) {
  const { t, i18n } = useUiTranslation();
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
        locale={locale ?? (i18n.language === 'vi' ? vi : enUS)}
        onSelect={(date) => onValueChange({ ...value, date })}
      />
      <div className="grid grid-cols-2 gap-2">
        <TimeColumn
          label={t('time.hour')}
          count={24}
          value={hour}
          onChange={(hour) => onValueChange({ ...value, hour })}
        />
        <TimeColumn
          label={t('time.minute')}
          count={60}
          value={minute}
          onChange={(minute) => onValueChange({ ...value, minute })}
        />
      </div>
    </div>
  );
}
