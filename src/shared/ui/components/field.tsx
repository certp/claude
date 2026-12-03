import type { ComponentProps } from 'react';

import { cn } from '#/ui/utils.ts';

export function Field({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="field"
      className={cn('grid min-w-0 gap-1.5', className)}
      {...props}
    />
  );
}

export function FieldLabel({ className, ...props }: ComponentProps<'label'>) {
  return (
    <label
      data-slot="field-label"
      className={cn('text-xs font-medium text-muted-foreground', className)}
      {...props}
    />
  );
}
