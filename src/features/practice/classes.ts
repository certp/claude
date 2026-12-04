import { cn } from '#/ui/utils.ts';

export { cn } from '#/ui/utils.ts';

export function segmentClass(active = false, extra = '') {
  return cn(
    'inline-flex min-h-8 cursor-pointer items-center justify-center rounded-md border border-transparent px-3 py-1.5 text-sm font-semibold no-underline transition-colors max-lg:min-h-11',
    active
      ? 'on border-primary bg-primary text-primary-foreground shadow-sm'
      : 'bg-transparent text-muted hover:bg-card hover:text-foreground',
    extra,
  );
}

const workspaceLayoutClass =
  'layout mx-auto grid max-w-[1760px] 3xl:max-w-[1840px] items-start gap-4 p-4 desktop:gap-6 desktop:p-6 max-lg:grid-cols-[minmax(0,1fr)] md:max-lg:gap-3 md:max-lg:p-4 max-md:gap-2 max-md:px-2 max-md:py-2';

export const practiceLayoutClass =
  workspaceLayoutClass +
  ' lg:max-desktop:grid-cols-[220px_minmax(0,1fr)] desktop:max-3xl:grid-cols-[260px_minmax(0,1fr)] 3xl:grid-cols-[320px_minmax(0,1fr)]';

export const learnLayoutClass =
  workspaceLayoutClass +
  ' lg:max-2xl:grid-cols-[200px_minmax(0,1fr)] 2xl:max-3xl:grid-cols-[240px_minmax(0,1fr)] 3xl:grid-cols-[320px_minmax(0,1fr)]';

export const practiceMainClass = 'main flex min-w-0 flex-col gap-4 max-md:gap-2 md:max-lg:gap-3';

export const questionPanelClass =
  'panel qcard rounded-2xl border border-border bg-card p-4 2xl:p-6 shadow-sm max-lg:shadow-none max-md:rounded-xl max-md:p-3';

export const questionControlsClass =
  'qfoot mt-6 flex flex-wrap justify-between gap-2.5 border-t border-line pt-5 max-md:mt-4 max-md:gap-1.5 max-md:pt-3 max-md:[&>button]:flex-1 max-md:[&>button]:px-1.5 max-md:[&>button]:whitespace-normal';
