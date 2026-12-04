import { Link } from '@tanstack/react-router';
import { MoreHorizontal, X } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useRef, useState, useSyncExternalStore } from 'react';

import type { Certificate, PracticeMode } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { compactWorkspaceQuery } from '#/ui/breakpoints.ts';
import { Badge } from '#/ui/components/badge.tsx';
import { Button } from '#/ui/components/button.tsx';
import {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '#/ui/components/dialog.tsx';
import { Progress as ProgressBar } from '#/ui/components/progress.tsx';
import { Icon } from '#/ui/Icon.tsx';

import { segmentClass } from './classes';

function subscribeCompactToolbar(onChange: () => void) {
  const query = window.matchMedia(compactWorkspaceQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function isCompactToolbar() {
  return window.matchMedia(compactWorkspaceQuery).matches;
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
      <header className="topbar sticky top-0 z-20 shrink-0 border-b border-line bg-card/95 backdrop-blur-[10px] max-lg:border-transparent max-lg:bg-workspace max-lg:pt-2">
        <div className="topbar-in relative mx-auto flex max-w-[1760px] flex-wrap items-center gap-2 px-3 py-2 max-lg:mx-2 max-lg:flex-nowrap max-lg:rounded-xl max-lg:bg-workspace-tint max-lg:py-1 max-md:gap-1 max-md:px-2 sm:gap-3 sm:px-4 3xl:max-w-[1840px] 3xl:px-6">
          <Link
            className="back grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink no-underline hover:border-primary hover:text-primary max-lg:border-transparent max-lg:bg-transparent lg:size-9"
            id="btn-home"
            title={t('common.chooseCert')}
            aria-label={t('common.backToCerts')}
            to="/"
          >
            <Icon name="back" />
          </Link>
          <div
            className="brand flex min-w-0 flex-1 items-center gap-2 max-md:overflow-hidden [&_b]:block [&_b]:truncate [&_b]:text-sm [&_b]:leading-tight [&_small]:text-xs [&_small]:text-muted max-md:[&>div:last-child]:hidden"
            style={{ '--accent': cert.accent } as CSSProperties}
          >
            <div
              className="badge grid h-9 min-w-0 shrink-0 place-items-center rounded-lg bg-accent px-2 text-[11px] font-bold whitespace-nowrap text-white max-md:h-auto max-md:max-w-full max-md:shrink max-md:justify-items-start max-md:gap-0 max-md:bg-transparent! max-md:px-0 max-md:text-sm max-md:text-primary"
              style={{ background: cert.accent }}
            >
              {cert.code}
              <span className="hidden text-[11px] font-normal text-muted-foreground max-md:block">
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
            className="seg inline-flex shrink-0 gap-1 rounded-lg bg-card p-1 max-md:p-0.5"
            style={{ '--accent': cert.accent } as CSSProperties}
          >
            {['learn', 'exam'].map((m) => (
              <Link
                key={m}
                to="/$cert/$mode/"
                params={{ cert: cert.id, mode: m }}
                data-mode={m}
                aria-current={mode === m ? 'page' : undefined}
                className={segmentClass(mode === m, 'px-2.5 max-md:px-2 sm:px-3')}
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
                  className="mobile-toggle size-11 px-0 aria-expanded:border-primary aria-expanded:bg-primary aria-expanded:text-primary-foreground max-lg:min-h-11 sm:size-auto sm:px-3 lg:min-h-9"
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
                  <span className="max-md:sr-only">{t('common.settings')}</span>
                </Button>
              }
            />
          )}
          {actions && !compact && (
            <div className="order-last flex w-full items-center justify-end gap-1 max-lg:hidden lg:order-none lg:w-auto lg:shrink-0">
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

export function Progress({ value }: { value: number }) {
  return <ProgressBar value={value} />;
}

export function Chip({ color, children }: { color?: string; children: ReactNode }) {
  return (
    <Badge
      variant="outline"
      className="chip gap-2 px-3 py-1.5 text-xs max-md:px-2 max-md:py-1 [&_i]:size-2 [&_i]:rounded-full"
    >
      {color && <i style={{ background: 'var(--' + color + ')' }} />}
      {children}
    </Badge>
  );
}

export { QuestionMap } from './QuestionMap';
