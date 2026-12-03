import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { useUiTranslation } from '#/core/i18n.ts';
import { Button } from '#/ui/components/button.tsx';
import { SheetClose, SheetContent, SheetTitle } from '#/ui/components/sheet.tsx';

export function ExamQuestionSheet({
  nextUnanswered,
  nextFlagged,
  left,
  flaggedCount,
  go,
  close,
  children,
}: {
  nextUnanswered: number;
  nextFlagged: number;
  left: number;
  flaggedCount: number;
  go: (index: number) => void;
  close: () => void;
  children: ReactNode;
}) {
  const { t } = useUiTranslation();

  return (
    <SheetContent
      aria-describedby={undefined}
      showCloseButton={false}
    >
      <div className="mb-2 flex items-center justify-between gap-2 px-2">
        <SheetTitle className="font-semibold">{t('exam.navigation')}</SheetTitle>
        <SheetClose
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('exam.closeQuestions')}
            >
              <X className="size-5" />
            </Button>
          }
        />
      </div>
      <div className="mb-2 grid grid-cols-2 gap-2 px-2">
        <Button
          variant="outline"
          disabled={nextUnanswered < 0}
          onClick={() => {
            close();
            go(nextUnanswered);
          }}
        >
          {t('exam.filterCount', { label: t('exam.incomplete'), count: left })}
        </Button>
        <Button
          variant="outline"
          disabled={nextFlagged < 0}
          onClick={() => {
            close();
            go(nextFlagged);
          }}
        >
          {t('exam.filterCount', { label: t('common.flag'), count: flaggedCount })}
        </Button>
      </div>
      {children}
    </SheetContent>
  );
}
