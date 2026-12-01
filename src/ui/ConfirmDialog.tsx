import type { ReactNode } from 'react';

import { buttonClass } from './classes';
import { Button } from './components/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from './components/alert-dialog';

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
          <AlertDialogTitle className="mb-2 text-lg font-semibold">{title}</AlertDialogTitle>
          <AlertDialogDescription className="mb-5 min-w-0 text-sm leading-relaxed [overflow-wrap:anywhere] text-muted">
            {children}
          </AlertDialogDescription>
          <div className="grid min-w-0 grid-cols-2 gap-3 sm:ml-auto sm:w-fit [&>button]:min-w-0 [&>button]:px-3 [&>button]:whitespace-normal">
            <AlertDialogCancel asChild>
              <Button
                type="button"
                className={buttonClass()}
                data-x="0"
              >
                {cancelLabel}
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                className={buttonClass(danger ? 'danger' : 'primary')}
                data-x="1"
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </AlertDialogAction>
          </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
