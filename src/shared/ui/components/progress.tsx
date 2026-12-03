import { Progress as ProgressPrimitive } from '@base-ui/react/progress';

import { cn } from '#/ui/utils.ts';

function Progress({
  children,
  className,
  'aria-label': label = 'Tiến độ',
  ...props
}: Omit<ProgressPrimitive.Root.Props, 'className'> & { className?: string }) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      aria-label={label}
      className={className}
      {...props}
    >
      {children ?? (
        <ProgressTrack>
          <ProgressIndicator />
        </ProgressTrack>
      )}
    </ProgressPrimitive.Root>
  );
}

function ProgressTrack({
  className,
  ...props
}: Omit<ProgressPrimitive.Track.Props, 'className'> & { className?: string }) {
  return (
    <ProgressPrimitive.Track
      data-slot="progress-track"
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-secondary', className)}
      {...props}
    />
  );
}

function ProgressIndicator({
  className,
  ...props
}: Omit<ProgressPrimitive.Indicator.Props, 'className'> & { className?: string }) {
  return (
    <ProgressPrimitive.Indicator
      data-slot="progress-indicator"
      className={cn(
        'h-full rounded-full bg-accent transition-[width] motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  );
}

const ProgressLabel = ProgressPrimitive.Label;
const ProgressValue = ProgressPrimitive.Value;

export { Progress, ProgressTrack, ProgressIndicator, ProgressLabel, ProgressValue };
