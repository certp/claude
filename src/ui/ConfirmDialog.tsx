import * as AlertDialog from '@radix-ui/react-alert-dialog';
import type { ReactNode } from 'react';

import { buttonClass } from './classes';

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
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-[rgba(10,12,28,.55)] backdrop-blur-[3px] motion-safe:animate-dialog-fade" />
        <AlertDialog.Content
          id="modal-root"
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%_-_40px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-[20px] bg-surface p-[26px] shadow-[0_24px_60px_rgba(0,0,0,.35)] motion-safe:animate-dialog-fade"
        >
          <AlertDialog.Title className="mb-2 text-[19px] font-bold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mb-[22px] text-muted">
            {children}
          </AlertDialog.Description>
          <div className="flex justify-end gap-2.5">
            <AlertDialog.Cancel asChild>
              <button
                type="button"
                className={buttonClass()}
                data-x="0"
              >
                {cancelLabel}
              </button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <button
                type="button"
                className={buttonClass(danger ? 'danger' : 'primary')}
                data-x="1"
                onClick={onConfirm}
              >
                {confirmLabel}
              </button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
