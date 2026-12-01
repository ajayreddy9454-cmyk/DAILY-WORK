import { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  danger = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const value = dialog.returnValue;
      dialog.returnValue = '';
      if (value === 'confirm') {
        onConfirm();
      } else {
        onCancel();
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onConfirm, onCancel]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      closedby="any"
      className="rounded-2xl"
    >
      <div className="glass-card-elevated rounded-2xl p-6 max-w-md w-full border border-white/15">
        <div className="flex items-start gap-4">
          <div
            className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${
              danger
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                : 'bg-violet-500/20 text-violet-400 border border-violet-500/30'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 id={titleId} className="text-lg font-bold tracking-tight">
              {title}
            </h1>
            <p id={descId} className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <form method="dialog" className="mt-6 flex items-center justify-end gap-3">
          <button
            type="submit"
            value="cancel"
            autoFocus
            className="px-4 py-2 rounded-xl text-sm font-medium bg-[var(--bg-subtle)] hover:opacity-90 border border-[var(--border-glass)] transition cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            value="confirm"
            className={`px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-lg transition cursor-pointer ${
              danger
                ? 'bg-gradient-to-r from-rose-500 to-pink-600 hover:brightness-110'
                : 'bg-gradient-to-r from-violet-600 to-blue-600 hover:brightness-110'
            }`}
          >
            {confirmLabel}
          </button>
        </form>
      </div>
    </dialog>
  );
}
