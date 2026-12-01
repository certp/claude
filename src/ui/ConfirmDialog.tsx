import type { ReactNode } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './components/alert-dialog';
import { Button } from './components/button';

export function ConfirmDialog({
  title,
  children,
  confirmLabel = 'Đồng ý',
  cancelLabel = 'Hủy',
  danger = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent id="modal-root">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg font-semibold">{title}</AlertDialogTitle>
          <AlertDialogDescription className="min-w-0 text-sm leading-relaxed [overflow-wrap:anywhere] text-muted">
            {children}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-4 grid min-w-0 grid-cols-2 gap-3 sm:ml-auto sm:w-fit [&>button]:min-w-0 [&>button]:px-3 [&>button]:whitespace-normal">
          <AlertDialogCancel
            render={
              <Button
                type="button"
                variant="outline"
                data-x="0"
              >
                {cancelLabel}
              </Button>
            }
          />
          <AlertDialogAction
            type="button"
            variant={danger ? 'destructive' : 'default'}
            data-x="1"
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
