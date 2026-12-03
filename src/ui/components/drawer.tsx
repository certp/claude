import { Drawer as DrawerPrimitive } from '@base-ui/react/drawer';
import { X } from 'lucide-react';

import { useUiTranslation } from '../../core/i18n';
import { cn } from '../utils';
import { Button } from './button';
import { overlayContainer } from './overlay-container';

// Bottom-oriented shadcn Base UI Drawer, using the existing certificate portal and tokens.
const Drawer = DrawerPrimitive.Root;
const DrawerTrigger = DrawerPrimitive.Trigger;
const DrawerClose = DrawerPrimitive.Close;
const DrawerTitle = DrawerPrimitive.Title;

function DrawerContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: Omit<DrawerPrimitive.Popup.Props, 'className'> & {
  className?: string;
  showCloseButton?: boolean;
}) {
  const { t } = useUiTranslation();

  return (
    <DrawerPrimitive.Portal container={overlayContainer()}>
      <DrawerPrimitive.Backdrop
        data-slot="drawer-overlay"
        className="fixed inset-0 z-50 min-h-dvh bg-black/50 opacity-[calc(1-var(--drawer-swipe-progress,0))] transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0 supports-[-webkit-touch-callout:none]:absolute motion-reduce:transition-none"
      />
      <DrawerPrimitive.Viewport className="fixed inset-0 z-50">
        <DrawerPrimitive.Popup
          data-slot="drawer-popup"
          className={cn(
            'fixed inset-x-0 bottom-0 flex h-[calc(100dvh-1rem)] min-h-0 w-full translate-y-[calc(var(--drawer-snap-point-offset,0px)+var(--drawer-swipe-movement-y,0px))] flex-col overflow-hidden rounded-t-2xl border border-border bg-card text-foreground shadow-lg transition-transform duration-300 ease-out outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full data-swiping:duration-0 motion-reduce:transition-none',
            className,
          )}
          {...props}
        >
          <div
            data-slot="drawer-swipe-handle"
            aria-hidden="true"
            className="flex h-6 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
          >
            <div className="h-1 w-10 rounded-full bg-muted/40" />
          </div>
          <DrawerPrimitive.Content
            data-slot="drawer-content"
            className="relative max-h-[calc(100%_-_var(--drawer-snap-point-offset,0px)_-_1.5rem)] min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            {children}
            {showCloseButton && (
              <DrawerClose
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-0 right-3 size-11"
                    aria-label={t('common.close')}
                  />
                }
              >
                <X className="size-4" />
              </DrawerClose>
            )}
          </DrawerPrimitive.Content>
        </DrawerPrimitive.Popup>
      </DrawerPrimitive.Viewport>
    </DrawerPrimitive.Portal>
  );
}

export { Drawer, DrawerTrigger, DrawerClose, DrawerTitle, DrawerContent };
