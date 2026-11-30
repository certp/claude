import { buttonVariants } from './components/button';
import { cn } from './utils';

export { cn } from './utils';

export function buttonClass(
  variant: 'default' | 'primary' | 'danger' | 'accent' = 'default',
  extra = '',
) {
  const variants = {
    default: 'outline',
    primary: 'default',
    danger: 'destructive',
    accent: 'cert',
  } as const;

  return cn(
    buttonVariants({ variant: variants[variant] }),
    'btn',
    variant === 'primary' || variant === 'accent'
      ? 'primary'
      : variant === 'danger'
        ? 'danger'
        : '',
    extra,
  );
}

export function segmentClass(active = false, extra = '') {
  return cn(
    'inline-flex cursor-pointer items-center justify-center rounded-md px-[18px] py-[7px] text-sm font-medium no-underline max-[760px]:min-h-11 max-[760px]:px-[11px] max-[760px]:py-[5px]',
    active ? 'on bg-background text-foreground shadow-xs' : 'bg-transparent text-muted',
    extra,
  );
}

export const practiceLayoutClass =
  'layout mx-auto grid max-w-[1400px] grid-cols-[292px_minmax(0,1fr)] items-start gap-6 p-6 max-[900px]:grid-cols-1 max-[900px]:p-3.5 max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-2.5';

export const practiceMainClass = 'main flex min-w-0 flex-col gap-4 max-[760px]:gap-2.5';

export const questionPanelClass =
  'panel qcard rounded-2xl border border-border bg-card p-[clamp(18px,3vw,36px)] shadow-sm max-[760px]:p-[15px]';

export const questionControlsClass =
  'qfoot mt-[26px] flex flex-wrap justify-between gap-2.5 border-t border-line pt-5 max-[760px]:mt-[18px] max-[760px]:gap-1.5 max-[760px]:pt-[13px] max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:px-1.5 max-[760px]:[&>button]:whitespace-normal';
