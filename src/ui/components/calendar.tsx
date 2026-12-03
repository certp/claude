import { format } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, type ComponentProps } from 'react';
import { DayPicker, getDefaultClassNames, type DayButton } from 'react-day-picker';

import { cn } from '#/ui/utils.ts';

import { Button, buttonVariants } from './button';

// Adapted from the shadcn/ui New York Calendar registry for single-date selection.
function Calendar({
  className,
  classNames,
  components,
  ...props
}: ComponentProps<typeof DayPicker>) {
  const defaults = getDefaultClassNames();

  return (
    <DayPicker
      showOutsideDays={false}
      className={cn('group/calendar w-full bg-background [--cell-size:--spacing(9)]', className)}
      classNames={{
        root: cn('w-full', defaults.root),
        months: cn('relative flex flex-col gap-4', defaults.months),
        month: cn('flex w-full flex-col gap-3', defaults.month),
        nav: cn('absolute inset-x-0 top-0 flex items-center justify-between', defaults.nav),
        button_previous: cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'size-(--cell-size) min-h-0 p-0 aria-disabled:opacity-50',
          defaults.button_previous,
        ),
        button_next: cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'size-(--cell-size) min-h-0 p-0 aria-disabled:opacity-50',
          defaults.button_next,
        ),
        month_caption: cn(
          'flex h-(--cell-size) items-center justify-center text-sm font-semibold',
          defaults.month_caption,
        ),
        month_grid: cn('w-full table-fixed border-collapse', defaults.month_grid),
        weekday: cn('text-xs font-normal text-muted-foreground', defaults.weekday),
        day: cn('p-0.5 text-center', defaults.day),
        today: cn('rounded-md bg-secondary', defaults.today),
        outside: cn('text-muted-foreground opacity-50', defaults.outside),
        disabled: cn('opacity-40', defaults.disabled),
        hidden: cn('invisible', defaults.hidden),
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation, className, ...rest }) =>
          orientation === 'left' ? (
            <ChevronLeft
              className={cn('size-4', className)}
              {...rest}
            />
          ) : (
            <ChevronRight
              className={cn('size-4', className)}
              {...rest}
            />
          ),
        DayButton: CalendarDayButton,
        ...components,
      }}
      {...props}
    />
  );
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  ...props
}: ComponentProps<typeof DayButton>) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <Button
      ref={ref}
      variant={modifiers.selected ? 'default' : 'ghost'}
      size="icon"
      data-day={format(day.date, 'yyyy-MM-dd')}
      className={cn('aspect-square size-auto min-h-0 w-full p-0 font-normal', className)}
      {...props}
    />
  );
}

export { Calendar };
