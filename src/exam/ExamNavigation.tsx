import { LayoutGrid } from 'lucide-react';

import { useUiTranslation } from '#/core/i18n.ts';
import { Button } from '#/ui/components/button.tsx';
import { SheetTrigger } from '#/ui/components/sheet.tsx';
import { Icon } from '#/ui/Icon.tsx';

export function ExamNavigation({
  index,
  n,
  go,
}: {
  index: number;
  n: number;
  go: (index: number) => void;
}) {
  const { t } = useUiTranslation();

  return (
    <nav
      aria-label={t('exam.navigate')}
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 items-center gap-2 border-t border-border bg-card px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] min-[901px]:sticky min-[901px]:mt-2 min-[901px]:grid-cols-2 min-[901px]:rounded-xl min-[901px]:border min-[901px]:p-2 [&>button:disabled]:border-muted [&>button:disabled]:bg-secondary [&>button:disabled]:text-gray-ink [&>button:disabled]:opacity-100"
    >
      <Button
        variant="outline"
        className="btn min-h-11 border-muted bg-card px-2 font-semibold"
        id="btn-prev"
        disabled={index === 0}
        onClick={() => go(index - 1)}
      >
        <Icon name="arrowL" />
        {t('exam.previousShort')}
      </Button>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            id="exam-map-open"
            className="min-h-11 border-muted px-2 min-[901px]:hidden"
          >
            <LayoutGrid className="size-4" />
            {index + 1}/{n}
          </Button>
        }
      />
      <Button
        variant="default"
        className="min-h-11 px-2 font-semibold"
        id="btn-next"
        disabled={index === n - 1}
        onClick={() => go(index + 1)}
      >
        {t('exam.nextShort')} <Icon name="arrowR" />
      </Button>
    </nav>
  );
}
