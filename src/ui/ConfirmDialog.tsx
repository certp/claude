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
      <AlertDialog.Portal container={document.getElementById('app') ?? undefined}>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50 motion-safe:animate-dialog-fade" />
        <AlertDialog.Content
          id="modal-root"
          className="fixed inset-0 z-50 m-auto h-fit max-h-[calc(100dvh-32px)] w-[calc(100%_-_32px)] max-w-[440px] min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-4 text-foreground shadow-lg motion-safe:animate-dialog-fade sm:p-6"
        >
          <AlertDialog.Title className="mb-2 text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mb-5 min-w-0 text-sm leading-relaxed [overflow-wrap:anywhere] text-muted">
            {children}
          </AlertDialog.Description>
          <div className="grid min-w-0 grid-cols-2 gap-3 sm:ml-auto sm:w-fit [&>button]:min-w-0 [&>button]:px-3 [&>button]:whitespace-normal">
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
