import type { ComponentProps } from 'react';

import { cn } from '../utils';

export function Progress({
  value,
  className,
  ...props
}: ComponentProps<'div'> & { value: number }) {
  const percent = Math.max(0, Math.min(100, value));

  return (
    <div
      data-slot="progress"
      role="progressbar"
      aria-label="Tiến độ"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-secondary', className)}
      {...props}
    >
      <div
        data-slot="progress-indicator"
        className="h-full rounded-full bg-accent transition-[width] motion-reduce:transition-none dark:bg-[image:var(--aurora-action)]"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
