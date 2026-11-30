import { cva } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const buttonVariants = cva(
  'btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-[9px] text-sm font-semibold whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 max-[760px]:min-h-11 max-[560px]:px-[13px]',
  {
    variants: {
      variant: {
        default:
          'border-line bg-surface text-ink hover:border-primary hover:text-primary disabled:hover:border-line disabled:hover:text-ink',
        primary: 'primary border-primary bg-primary text-primary-ink enabled:hover:brightness-110',
        danger: 'danger border-bad bg-bad text-white enabled:hover:brightness-110',
        accent: 'primary border-accent bg-accent text-white enabled:hover:brightness-110',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export function buttonClass(
  variant: 'default' | 'primary' | 'danger' | 'accent' = 'default',
  extra = '',
) {
  return cn(buttonVariants({ variant }), extra);
}

export function segmentClass(active = false, extra = '') {
  return cn(
    'inline-flex cursor-pointer items-center justify-center rounded-[10px] px-[18px] py-[7px] text-sm font-bold no-underline max-[760px]:min-h-11 max-[760px]:px-[11px] max-[760px]:py-[5px]',
    active
      ? 'on bg-surface text-accent shadow-[0_1px_4px_rgba(20,23,43,.12)]'
      : 'bg-transparent text-muted',
    extra,
  );
}

export const practiceLayoutClass =
  'layout mx-auto grid max-w-[1400px] grid-cols-[292px_minmax(0,1fr)] items-start gap-5 p-5 max-[900px]:grid-cols-1 max-[900px]:p-3.5 max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-2.5 max-[760px]:p-2.5';

export const practiceMainClass =
  'main flex min-w-0 flex-col gap-4 max-[760px]:gap-2.5';

export const questionPanelClass =
  'panel qcard rounded-[16px] border border-line bg-surface p-[clamp(18px,3vw,32px)] shadow-panel max-[760px]:p-[15px]';

export const questionControlsClass =
  'qfoot mt-[26px] flex flex-wrap justify-between gap-2.5 border-t border-line pt-5 max-[760px]:mt-[18px] max-[760px]:gap-1.5 max-[760px]:pt-[13px] max-[760px]:[&>button]:flex-1 max-[760px]:[&>button]:px-1.5 max-[760px]:[&>button]:whitespace-normal';
