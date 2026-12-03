import { Dialog as SheetPrimitive } from '@base-ui/react/dialog';
import { X } from 'lucide-react';

import { useUiTranslation } from '#/core/i18n.ts';
import { cn } from '#/ui/utils.ts';

import { Button } from './button';
import { overlayContainer } from './overlay-container';

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetClose = SheetPrimitive.Close;
const SheetTitle = SheetPrimitive.Title;
const SheetDescription = SheetPrimitive.Description;

function SheetContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: Omit<SheetPrimitive.Popup.Props, 'className'> & {
  className?: string;
  showCloseButton?: boolean;
}) {
  const { t } = useUiTranslation();

  return (
    <SheetPrimitive.Portal container={overlayContainer()}>
      <SheetPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/50 motion-safe:animate-dialog-fade" />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        className={cn(
          'fixed inset-x-0 bottom-0 z-50 grid max-h-[80dvh] w-full gap-2 overflow-y-auto rounded-t-2xl border border-border bg-card p-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-foreground shadow-lg outline-none motion-safe:animate-dialog-fade',
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetClose
            render={
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-3 right-3"
                aria-label={t('common.close')}
              />
            }
          >
            <X className="size-4" />
          </SheetClose>
        )}
      </SheetPrimitive.Popup>
    </SheetPrimitive.Portal>
  );
}

export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetTitle, SheetDescription };
