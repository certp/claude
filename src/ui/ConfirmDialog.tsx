import * as AlertDialog from '@radix-ui/react-alert-dialog';
import type { ReactNode } from 'react';

import { buttonClass } from './classes';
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
    <AlertDialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50 motion-safe:animate-dialog-fade" />
        <AlertDialog.Content
          id="modal-root"
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%_-_40px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-background p-6 shadow-lg motion-safe:animate-dialog-fade"
        >
          <AlertDialog.Title className="mb-2 text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mb-[22px] text-muted">
            {children}
          </AlertDialog.Description>
          <div className="flex justify-end gap-2.5">
            <AlertDialog.Cancel asChild>
              <Button
                type="button"
                className={buttonClass()}
                data-x="0"
              >
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                type="button"
                className={buttonClass(danger ? 'danger' : 'primary')}
                data-x="1"
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
