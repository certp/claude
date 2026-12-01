import { Select as SelectPrimitive } from '@base-ui/react/select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '../utils';
import { overlayContainer } from './overlay-container';

type SelectOption = { value: string; label: string };

function SelectContent({
  className,
  children,
  'aria-label': label,
  ...props
}: ComponentProps<typeof SelectPrimitive.Popup>) {
  return (
    <SelectPrimitive.Portal container={overlayContainer()}>
      <SelectPrimitive.Positioner
        sideOffset={4}
        collisionPadding={12}
        alignItemWithTrigger={false}
        className="z-[60]"
      >
        <SelectPrimitive.Popup
          className={cn(
            'max-h-[var(--available-height)] max-w-[calc(100vw-24px)] min-w-[var(--anchor-width)] overflow-x-hidden overflow-y-auto rounded-md border border-border bg-card text-foreground shadow-md',
            className,
          )}
          {...props}
        >
          <SelectPrimitive.ScrollUpArrow className="flex justify-center p-1">
            <ChevronUp className="size-4" />
          </SelectPrimitive.ScrollUpArrow>
          <SelectPrimitive.List
            data-slot="select-content"
            aria-label={label}
            className="p-1"
          >
            {children}
          </SelectPrimitive.List>
          <SelectPrimitive.ScrollDownArrow className="flex justify-center p-1">
            <ChevronDown className="size-4" />
          </SelectPrimitive.ScrollDownArrow>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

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
  return (
    <div className="grid min-w-0 gap-1.5">
      <label
        htmlFor={id}
        className="text-xs font-medium text-muted-foreground"
      >
        {label}
      </label>
      <SelectPrimitive.Root
        value={value}
        items={[...options]}
        onValueChange={(next) => {
          if (next !== null) onValueChange(next);
        }}
      >
        <SelectPrimitive.Trigger
          id={id}
          data-slot="select-trigger"
          className="flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-left text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/40 data-popup-open:border-primary sm:min-h-9 [&>span]:min-w-0 [&>span]:truncate"
        >
          <SelectPrimitive.Value placeholder={label} />
          <SelectPrimitive.Icon
            render={<ChevronDown className="size-4 shrink-0 text-muted-foreground" />}
          />
        </SelectPrimitive.Trigger>
        <SelectContent aria-label={label}>
          {options.map((option) => (
            <SelectPrimitive.Item
              key={option.value}
              value={option.value}
              className="relative flex min-h-11 cursor-default items-center rounded-sm py-2 pr-8 pl-2 text-sm outline-none data-highlighted:bg-primary-soft data-highlighted:text-primary sm:min-h-8"
            >
              <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
              <SelectPrimitive.ItemIndicator className="absolute right-2 flex items-center justify-center">
                <Check className="size-4 text-primary" />
              </SelectPrimitive.ItemIndicator>
            </SelectPrimitive.Item>
          ))}
        </SelectContent>
      </SelectPrimitive.Root>
    </div>
  );
}
