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
    'inline-flex min-h-8 cursor-pointer items-center justify-center rounded-md border border-transparent px-3 py-1.5 text-sm font-semibold no-underline transition-colors max-[760px]:min-h-10',
    active
      ? 'on border-primary bg-primary text-primary-foreground shadow-sm'
      : 'bg-transparent text-muted hover:bg-card hover:text-foreground',
    extra,
  );
}

const workspaceLayoutClass =
  'layout mx-auto grid max-w-[1760px] min-[1800px]:max-w-[1840px] items-start gap-4 p-4 min-[1440px]:gap-6 min-[1440px]:p-6 max-[900px]:grid-cols-[minmax(0,1fr)] max-[900px]:p-3.5 max-[760px]:gap-3 max-[760px]:p-3';

export const practiceLayoutClass =
  workspaceLayoutClass +
  ' min-[901px]:grid-cols-[220px_minmax(0,1fr)] min-[1440px]:grid-cols-[260px_minmax(0,1fr)] min-[1800px]:grid-cols-[320px_minmax(0,1fr)]';

export const learnLayoutClass =
  workspaceLayoutClass +
  ' min-[901px]:grid-cols-[200px_minmax(0,1fr)] min-[1536px]:max-[1799px]:grid-cols-[240px_minmax(0,1fr)] min-[1800px]:grid-cols-[320px_minmax(0,1fr)]';

export const practiceMainClass = 'main flex min-w-0 flex-col gap-4 max-[760px]:gap-3';

export const questionPanelClass =
  'panel qcard rounded-2xl border border-border bg-card p-4 min-[1536px]:p-6 shadow-sm max-[760px]:p-[15px]';

export const questionControlsClass =
  'qfoot mt-[26px] flex flex-wrap justify-between gap-2.5 border-t border-line pt-5 max-[760px]:mt-[18px] max-[760px]:gap-1.5 max-[760px]:pt-[13px] max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:px-1.5 max-[760px]:[&>button]:whitespace-normal';
