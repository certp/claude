import { ChevronDown, ChevronUp } from 'lucide-react';
import type { ReactNode } from 'react';

import { useUiTranslation } from '#/core/i18n.ts';
import { Button } from '#/ui/components/button.tsx';

export function QuestionMap({
  items,
  current = -1,
  onGo,
  title,
  header,
  mode = 'learn',
  open,
  setOpen,
  drawer = false,
}: {
  items: { id?: string; cls?: string; flagged?: boolean }[];
  current?: number;
  onGo: (i: number) => void;
  title?: string;
  header?: ReactNode;
  mode?: 'learn' | 'run' | 'result';
  open: boolean;
  setOpen: (open: boolean) => void;
  drawer?: boolean;
}) {
  const { t } = useUiTranslation();

  return (
    <aside
      className={
        'panel side sticky top-[76px] flex max-h-[calc(100dvh_-_96px)] min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm max-lg:static max-lg:max-h-none max-md:gap-1 max-md:rounded-none max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:shadow-none lg:p-4 ' +
        (drawer
          ? 'static! max-h-none! border-0 bg-transparent p-2 shadow-none [&_.map-toggle]:hidden! [&_[id=map-slot]]:max-h-none!'
          : open
            ? 'map-open max-lg:pb-2'
            : 'max-lg:[&_[id=map-slot]]:hidden')
      }
    >
      <div className={drawer && !header ? 'hidden' : 'flex shrink-0 items-center gap-2'}>
        <div className="min-w-0 flex-1">
          {header ?? <h3 className="text-sm">{title ?? t('common.questionList')}</h3>}
        </div>
        <Button
          variant="secondary"
          size="icon"
          className="map-toggle ml-auto hidden size-11 shrink-0 cursor-pointer place-items-center rounded-lg bg-surface-alt text-ink aria-expanded:bg-primary aria-expanded:text-primary-foreground max-lg:grid"
          aria-label={open ? t('common.collapseList') : t('common.expandList')}
          title={open ? t('common.collapseList') : t('common.expandList')}
          aria-expanded={open}
          aria-controls="map-slot"
          onClick={() => setOpen(!open)}
        >
          {open ? (
            <ChevronUp
              aria-hidden="true"
              className="size-5"
            />
          ) : (
            <ChevronDown
              aria-hidden="true"
              className="size-5"
            />
          )}
        </Button>
      </div>
      <div
        id="map-slot"
        className="-mx-2 min-h-0 flex-auto overflow-x-hidden overflow-y-auto px-2 py-1 [scrollbar-width:thin] max-lg:max-h-40 max-lg:flex-none"
      >
        <div className="map grid grid-cols-5 gap-2 max-lg:grid-cols-[repeat(auto-fill,minmax(44px,1fr))] lg:max-2xl:grid-cols-4 2xl:max-3xl:grid-cols-6 3xl:grid-cols-7">
          {items.map((it, i) => (
            <Button
              key={it.id ?? i}
              variant="outline"
              className={
                'node relative grid aspect-square min-h-0 cursor-pointer place-items-center rounded-md border border-transparent p-0 text-[12.5px] font-normal shadow-none transition-[transform,background-color] duration-150 hover:brightness-95 aria-[current=step]:font-bold max-lg:min-h-11 3xl:text-sm ' +
                (it.cls === 'done'
                  ? mode === 'run'
                    ? 'done border-primary/40 bg-primary-soft text-primary'
                    : 'done border-ok/30 bg-ok-soft text-ok'
                  : it.cls === 'bad'
                    ? 'bad border-bad/30 bg-bad-soft text-bad'
                    : it.cls === 'partial'
                      ? 'partial border-warn bg-warn-soft text-warn'
                      : 'border-line bg-surface-alt text-gray-ink') +
                (i === current
                  ? it.cls === 'done' || it.cls === 'bad' || it.cls === 'partial'
                    ? ' cur border-primary! ring-2 ring-primary ring-offset-1 ring-offset-card'
                    : ' cur border-primary! bg-primary! text-primary-foreground! ring-2 ring-primary ring-offset-1 ring-offset-card'
                  : '')
              }
              data-go={i}
              aria-current={i === current ? 'step' : undefined}
              data-flagged={it.flagged || undefined}
              aria-label={[
                t('common.questionNumber', { count: i + 1 }),
                t(
                  it.cls === 'done'
                    ? mode === 'run'
                      ? 'common.answered'
                      : 'common.correct'
                    : it.cls === 'bad'
                      ? 'common.incorrect'
                      : it.cls === 'partial'
                        ? 'common.partial'
                        : 'common.unanswered',
                ),
                ...(it.flagged ? [t('common.flag')] : []),
              ].join(' • ')}
              onClick={() => onGo(i)}
            >
              {i + 1}
              {it.flagged && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -left-0.5 size-2.5 rounded-full border border-card bg-warn"
                />
              )}
            </Button>
          ))}
        </div>
      </div>
    </aside>
  );
}
