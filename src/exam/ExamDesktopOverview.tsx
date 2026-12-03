import { useUiTranslation } from '#/core/i18n.ts';
import { Button } from '#/ui/components/button.tsx';
import { Progress } from '#/ui/practice/Progress.tsx';

export function ExamDesktopOverview({
  answered,
  left,
  flaggedCount,
  n,
  nextUnanswered,
  nextFlagged,
  go,
}: {
  answered: number;
  left: number;
  flaggedCount: number;
  n: number;
  nextUnanswered: number;
  nextFlagged: number;
  go: (index: number) => void;
}) {
  const { t } = useUiTranslation();

  return (
    <aside
      id="exam-desktop-overview"
      aria-label={t('exam.overview')}
      className="sticky top-[108px] hidden max-h-[calc(100dvh-128px)] min-w-0 gap-4 overflow-x-hidden overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-sm min-[1536px]:grid"
    >
      <div>
        <h2 className="text-sm font-semibold">{t('exam.overview')}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{t('exam.liveProgress')}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-primary-soft p-3">
          <p className="text-xl font-bold text-primary tabular-nums">{answered}</p>
          <p className="text-xs text-muted-foreground">{t('common.answered')}</p>
        </div>
        <div className="rounded-lg bg-secondary p-3">
          <p className="text-xl font-bold tabular-nums">{left}</p>
          <p className="text-xs text-muted-foreground">{t('exam.incomplete')}</p>
        </div>
        <div className="col-span-2 flex items-center justify-between rounded-lg bg-warn-soft p-3">
          <span className="text-sm font-medium text-warn">{t('exam.flagged')}</span>
          <span className="font-bold text-warn tabular-nums">{flaggedCount}</span>
        </div>
      </div>
      <Progress value={(answered / n) * 100} />
      <div className="grid gap-2 border-t border-border pt-4">
        <Button
          variant="outline"
          disabled={nextUnanswered < 0}
          onClick={() => go(nextUnanswered)}
        >
          {t('exam.jumpUnanswered')}
        </Button>
        <Button
          variant="outline"
          disabled={nextFlagged < 0}
          onClick={() => go(nextFlagged)}
        >
          {t('exam.jumpFlagged')}
        </Button>
      </div>
      <div className="grid gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <h3 className="font-semibold text-foreground">{t('exam.shortcuts')}</h3>
        <div className="flex justify-between gap-2">
          <span>{t('exam.selectAnswer')}</span>
          <kbd className="rounded border border-border px-2">1–9</kbd>
        </div>
        <div className="flex justify-between gap-2">
          <span>{t('exam.changeQuestion')}</span>
          <kbd className="rounded border border-border px-2">← →</kbd>
        </div>
      </div>
    </aside>
  );
}
