import type { ComponentProps } from 'react';

import { cn } from '../utils';
import {
  Dialog as Sheet,
  DialogTrigger as SheetTrigger,
  DialogClose as SheetClose,
  DialogContent,
  DialogTitle as SheetTitle,
  DialogDescription as SheetDescription,
} from './dialog';

// shadcn Sheet uses the same Base UI Dialog primitives; only placement differs.
function SheetContent({ className, ...props }: ComponentProps<typeof DialogContent>) {
  return (
    <DialogContent
      className={cn(
        'inset-x-0 top-auto bottom-0 max-h-[80dvh] w-full max-w-full translate-x-0 translate-y-0 gap-2 rounded-t-2xl rounded-b-none p-3 pb-[max(1rem,env(safe-area-inset-bottom))]',
        className,
      )}
      {...props}
    />
  );
}

export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetTitle, SheetDescription };
