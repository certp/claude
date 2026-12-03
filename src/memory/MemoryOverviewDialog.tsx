import { ChartNoAxesCombined, X } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';

import type { QuestionBank } from '../catalog/types';
import { useUiTranslation } from '../core/i18n';
import { Button } from '../ui/components/button';
import {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '../ui/components/dialog';

const Overview = lazy(() => import('./MemoryOverviewCharts'));

export function MemoryOverviewDialog({
  bank,
  deadline,
}: {
  bank: QuestionBank;
  deadline?: number;
}) {
  const { t } = useUiTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
    >
      <DialogTrigger
        render={
          <Button
            id="memory-overview"
            aria-controls="memory-overview-dialog"
            variant="outline"
            size="sm"
            className="gap-1 px-2 max-[760px]:size-11 max-[760px]:border-transparent max-[760px]:bg-transparent max-[760px]:px-0 max-[760px]:shadow-none"
            aria-label={t('memory.statistics')}
          >
            <ChartNoAxesCombined
              className="size-4"
              aria-hidden="true"
            />
            <span className="max-[760px]:sr-only">{t('memory.statsShort')}</span>
          </Button>
        }
      />
      <DialogContent
        id="memory-overview-dialog"
        aria-describedby={undefined}
        showCloseButton={false}
        className="max-w-[760px] gap-0 overflow-hidden rounded-2xl p-0"
      >
        <div className="grid max-h-[calc(100dvh_-_34px)] min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)]">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <DialogTitle className="text-base font-semibold">
                {t('memory.statistics')}
              </DialogTitle>
              <p className="text-xs text-muted-foreground">{t('memory.entireCert')}</p>
            </div>
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('memory.closeStats')}
                >
                  <X
                    className="size-5"
                    aria-hidden="true"
                  />
                </Button>
              }
            />
          </div>
          <div className="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] gap-3 overflow-y-auto overscroll-contain bg-background p-3 sm:gap-4 sm:p-4">
            {open && (
              <Suspense fallback={<p role="status">{t('memory.loadingCharts')}</p>}>
                <Overview
                  bank={bank}
                  deadline={deadline}
                />
              </Suspense>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
