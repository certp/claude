import { Link } from '@tanstack/react-router';
import { ChevronDown, ChevronUp, MoreHorizontal, X } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useRef, useState, useSyncExternalStore } from 'react';

import type { Certificate, PracticeMode } from '../catalog/types';
import { useUiTranslation } from '../core/i18n';
import { segmentClass } from './classes';
import { Badge } from './components/badge';
import { Button } from './components/button';
import {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogTitle,
} from './components/dialog';
import { Progress as ProgressBar } from './components/progress';
import { Icon } from './Icon';

const compactToolbarQuery = '(max-width: 760px)';

function subscribeCompactToolbar(onChange: () => void) {
  const query = window.matchMedia(compactToolbarQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function isCompactToolbar() {
  return window.matchMedia(compactToolbarQuery).matches;
}

export function useCompactWorkspace() {
  return useSyncExternalStore(subscribeCompactToolbar, isCompactToolbar, () => false);
}

export function Topbar({
  cert,
  count,
  mode,
  actions,
  children,
}: {
  cert: Certificate;
  count: number;
  mode: PracticeMode;
  actions?: (onAction?: () => void) => ReactNode;
  children?: ReactNode;
}) {
  const { t } = useUiTranslation();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const compact = useCompactWorkspace();
  const settingsTriggerRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      open={settingsOpen}
      onOpenChange={setSettingsOpen}
    >
      <header className="topbar sticky top-0 z-20 shrink-0 border-b border-line bg-card/95 backdrop-blur-[10px] max-[760px]:border-transparent max-[760px]:bg-workspace max-[760px]:pt-2">
        <div className="topbar-in relative mx-auto flex max-w-[1760px] flex-wrap items-center gap-2 px-3 py-2 max-[760px]:mx-2 max-[760px]:flex-nowrap max-[760px]:gap-1 max-[760px]:rounded-xl max-[760px]:bg-workspace-tint max-[760px]:px-2 max-[760px]:py-1 min-[1800px]:max-w-[1840px] min-[1800px]:px-6 sm:gap-3 sm:px-4">
          <Link
            className="back grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink no-underline hover:border-primary hover:text-primary max-[760px]:border-transparent max-[760px]:bg-transparent sm:size-9"
            id="btn-home"
            title={t('common.chooseCert')}
            aria-label={t('common.backToCerts')}
            to="/"
          >
            <Icon name="back" />
          </Link>
          <div
            className="brand flex min-w-0 flex-1 items-center gap-2 max-[760px]:overflow-hidden [&_b]:block [&_b]:truncate [&_b]:text-sm [&_b]:leading-tight [&_small]:text-xs [&_small]:text-muted max-[760px]:[&>div:last-child]:hidden"
            style={{ '--accent': cert.accent } as CSSProperties}
          >
            <div
              className="badge grid h-9 min-w-0 shrink-0 place-items-center rounded-lg bg-accent px-2 text-[11px] font-bold whitespace-nowrap text-white max-[760px]:h-auto max-[760px]:max-w-full max-[760px]:shrink max-[760px]:justify-items-start max-[760px]:gap-0 max-[760px]:bg-transparent! max-[760px]:px-0 max-[760px]:text-sm max-[760px]:text-primary"
              style={{ background: cert.accent }}
            >
              {cert.code}
              <span className="hidden text-[11px] font-normal text-muted-foreground max-[760px]:block">
                {cert.sub}
              </span>
            </div>
            <div className="min-w-0">
              <b>{cert.name}</b>
              <small>
                {cert.sub} • {t('common.count', { count })}
              </small>
            </div>
          </div>
          <div
            className="seg inline-flex shrink-0 gap-1 rounded-lg bg-card p-1 max-[760px]:p-0.5"
            style={{ '--accent': cert.accent } as CSSProperties}
          >
            {['learn', 'exam'].map((m) => (
              <Link
                key={m}
                to="/$cert/$mode/"
                params={{ cert: cert.id, mode: m }}
                data-mode={m}
                aria-current={mode === m ? 'page' : undefined}
                className={segmentClass(mode === m, 'px-2.5 max-[760px]:px-2 sm:px-3')}
              >
                {m === 'learn' ? t('common.learn') : t('common.exam')}
              </Link>
            ))}
          </div>
          {mode === 'learn' && children && (
            <DialogTrigger
              render={
                <Button
                  variant="ghost"
                  className="mobile-toggle size-11 px-0 aria-expanded:border-primary aria-expanded:bg-primary aria-expanded:text-primary-foreground sm:size-auto sm:min-h-9 sm:px-3"
                  ref={settingsTriggerRef}
                  id="settings-toggle"
                  aria-controls="header-actions"
                  aria-label={t('common.options')}
                  title={t('common.options')}
                >
                  <MoreHorizontal
                    className="size-5"
                    aria-hidden="true"
                  />
                  <span className="max-[760px]:sr-only">{t('common.settings')}</span>
                </Button>
              }
            />
          )}
          {actions && !compact && (
            <div className="order-last flex w-full items-center justify-end gap-1 max-[760px]:hidden min-[1024px]:order-none min-[1024px]:w-auto min-[1024px]:shrink-0">
              {actions()}
            </div>
          )}
          {mode === 'learn' && children && (
            <DialogContent
              id="header-actions"
              finalFocus={settingsTriggerRef}
              aria-describedby={undefined}
              showCloseButton={false}
              className="max-w-[600px] gap-0 overflow-hidden rounded-2xl p-0"
            >
              <div className="grid max-h-[calc(100dvh_-_34px)] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
                <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
                  <DialogTitle className="text-base font-semibold">
                    {t('common.learnSettings')}
                  </DialogTitle>
                  <DialogClose
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('common.closeSettings')}
                      >
                        <X
                          className="size-5"
                          aria-hidden="true"
                        />
                      </Button>
                    }
                  />
                </div>
                <div className="grid min-h-0 min-w-0 gap-4 overflow-x-hidden overflow-y-auto overscroll-contain p-4 sm:p-5">
                  {compact && actions && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {actions(() => setSettingsOpen(false))}
                    </div>
                  )}
                  {children}
                </div>
                <div className="flex justify-end border-t border-border px-4 py-3 sm:px-5">
                  <DialogClose
                    render={
                      <Button className="min-h-11 w-full sm:min-h-9 sm:w-auto">
                        {t('common.done')}
                      </Button>
                    }
                  />
                </div>
              </div>
            </DialogContent>
          )}
        </div>
      </header>
    </Dialog>
  );
}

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
        'panel side sticky top-[76px] flex max-h-[calc(100dvh_-_96px)] min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm max-[900px]:static max-[900px]:max-h-none max-[760px]:gap-1 max-[760px]:rounded-none max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:p-0 max-[760px]:shadow-none min-[901px]:max-[1023px]:top-[116px] min-[901px]:max-[1023px]:max-h-[calc(100dvh_-_136px)] lg:p-4 ' +
        (drawer
          ? 'static! max-h-none! border-0 p-2 shadow-none [&_.map-toggle]:hidden! [&_[id=map-slot]]:max-h-none!'
          : open
            ? 'map-open max-[900px]:pb-2'
            : 'max-[900px]:[&_[id=map-slot]]:hidden')
      }
    >
      <div className={drawer && !header ? 'hidden' : 'flex shrink-0 items-center gap-2'}>
        <div className="min-w-0 flex-1">
          {header ?? <h3 className="text-sm">{title ?? t('common.questionList')}</h3>}
        </div>
        <Button
          variant="secondary"
          size="icon"
          className="map-toggle ml-auto hidden size-11 shrink-0 cursor-pointer place-items-center rounded-lg bg-surface-alt text-ink aria-expanded:bg-primary aria-expanded:text-primary-foreground max-[900px]:grid"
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
        className="-mx-2 min-h-0 flex-auto overflow-x-hidden overflow-y-auto px-2 py-1 [scrollbar-width:thin] max-[900px]:max-h-40 max-[900px]:flex-none"
      >
        <div className="map grid grid-cols-5 gap-2 max-[900px]:grid-cols-[repeat(auto-fill,minmax(36px,1fr))] max-[760px]:grid-cols-[repeat(auto-fill,minmax(44px,1fr))] min-[901px]:max-[1535px]:grid-cols-4 min-[1536px]:max-[1799px]:grid-cols-6 min-[1800px]:grid-cols-7">
          {items.map((it, i) => (
            <Button
              key={it.id ?? i}
              variant="outline"
              className={
                'node relative grid aspect-square min-h-0 cursor-pointer place-items-center rounded-md border border-transparent p-0 text-[12.5px] font-normal shadow-none transition-[transform,background-color] duration-150 hover:brightness-95 aria-[current=step]:font-bold max-[760px]:min-h-11 min-[1800px]:text-sm ' +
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

export function Progress({ value }: { value: number }) {
  return <ProgressBar value={value} />;
}

export function Chip({ color, children }: { color?: string; children: ReactNode }) {
  return (
    <Badge
      variant="outline"
      className="chip gap-2 px-3 py-1.5 text-xs max-[760px]:px-2 max-[760px]:py-1 [&_i]:size-2 [&_i]:rounded-full"
    >
      {color && <i style={{ background: 'var(--' + color + ')' }} />}
      {children}
    </Badge>
  );
}
