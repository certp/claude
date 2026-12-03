import { Link } from '@tanstack/react-router';
import { SlidersHorizontal, X } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useRef, useState } from 'react';

import type { Certificate, PracticeMode } from '#/catalog/types.ts';
import { useUiTranslation } from '#/core/i18n.ts';
import { segmentClass } from '#/practice/classes.ts';
import { Button } from '#/ui/components/button.tsx';
import {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '#/ui/components/dialog.tsx';
import { Icon } from '#/ui/Icon.tsx';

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
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useUiTranslation();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsTriggerRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      open={settingsOpen}
      onOpenChange={setSettingsOpen}
    >
      <header className="topbar sticky top-0 z-20 shrink-0 border-b border-line bg-surface/95 backdrop-blur-[10px]">
        <div className="topbar-in relative mx-auto flex max-w-[1760px] flex-wrap items-center gap-2 px-3 py-2 min-[1800px]:max-w-[1840px] min-[1800px]:px-6 sm:gap-3 sm:px-4">
          <Link
            className="back grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink no-underline hover:border-primary hover:text-primary sm:size-9"
            id="btn-home"
            title={t('common.chooseCert')}
            aria-label={t('common.backToCerts')}
            to="/"
          >
            <Icon name="back" />
          </Link>
          <div
            className="brand flex min-w-0 flex-1 items-center gap-2 [&_b]:block [&_b]:truncate [&_b]:text-sm [&_b]:leading-tight [&_small]:text-xs [&_small]:text-muted max-[760px]:[&>div:last-child]:hidden"
            style={{ '--accent': cert.accent } as CSSProperties}
          >
            <div
              className="badge grid h-9 shrink-0 place-items-center rounded-lg bg-accent px-2 text-[11px] font-bold whitespace-nowrap text-white"
              style={{ background: cert.accent }}
            >
              {cert.code}
            </div>
            <div className="min-w-0">
              <b>{cert.name}</b>
              <small>
                {cert.sub} • {t('common.count', { count })}
              </small>
            </div>
          </div>
          <div
            className="seg inline-flex shrink-0 gap-1 rounded-lg bg-secondary p-1"
            style={{ '--accent': cert.accent } as CSSProperties}
          >
            {['learn', 'exam'].map((m) => (
              <Link
                key={m}
                to="/$cert/$mode/"
                params={{ cert: cert.id, mode: m }}
                data-mode={m}
                aria-current={mode === m ? 'page' : undefined}
                className={segmentClass(mode === m, 'px-2.5 sm:px-3')}
              >
                {m === 'learn' ? t('common.learn') : t('common.exam')}
              </Link>
            ))}
          </div>
          {mode === 'learn' && children && (
            <DialogTrigger
              render={
                <Button
                  variant="outline"
                  className="mobile-toggle size-11 px-0 aria-expanded:border-primary aria-expanded:bg-primary aria-expanded:text-primary-foreground sm:size-auto sm:min-h-9 sm:px-3"
                  ref={settingsTriggerRef}
                  id="settings-toggle"
                  aria-controls="header-actions"
                  aria-label={t('common.options')}
                  title={t('common.options')}
                >
                  <SlidersHorizontal
                    className="size-4"
                    aria-hidden="true"
                  />
                  <span className="max-[760px]:sr-only">{t('common.settings')}</span>
                </Button>
              }
            />
          )}
          {actions && (
            <div className="order-last flex w-full items-center justify-end gap-1 min-[1024px]:order-none min-[1024px]:w-auto min-[1024px]:shrink-0">
              {actions}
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
