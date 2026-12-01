import { useEffect, useId, useRef, useState } from 'react';
import { CloudUpload, Download, ShieldCheck } from 'lucide-react';

interface MigrationDialogProps {
  open: boolean;
  counts: {
    timetable: number;
    tasks: number;
    folders: number;
    notes: number;
    vaultNotes: number;
  };
  onBackupAndMigrate: () => Promise<void>;
  onMigrateOnly: () => Promise<void>;
  onSkip: () => void;
}

export function MigrationDialog({
  open,
  counts,
  onBackupAndMigrate,
  onMigrateOnly,
  onSkip,
}: MigrationDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [busy, setBusy] = useState<'backup' | 'migrate' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      setError('');
      setBusy(null);
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  const handleAction = async (kind: 'backup' | 'migrate') => {
    setError('');
    setBusy(kind);
    try {
      if (kind === 'backup') {
        await onBackupAndMigrate();
      } else {
        await onMigrateOnly();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Migration failed. Your local data is safe.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} closedby="none" className="rounded-2xl">
      <div className="glass-card-elevated rounded-2xl p-6 max-w-lg w-full border border-white/15 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center shadow-lg shrink-0">
            <CloudUpload className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 id={titleId} className="text-lg font-extrabold tracking-tight">
              Migrate Local Data to Cloud Firestore?
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              Your cloud account is currently empty, and you have existing local IndexedDB data on this device. Your local data will be preserved.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)]">
            <span className="text-[var(--text-muted)]">Timetable:</span>{' '}
            <strong>{counts.timetable}</strong>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)]">
            <span className="text-[var(--text-muted)]">Tasks:</span>{' '}
            <strong>{counts.tasks}</strong>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)]">
            <span className="text-[var(--text-muted)]">Folders:</span>{' '}
            <strong>{counts.folders}</strong>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)]">
            <span className="text-[var(--text-muted)]">Ideas Notes:</span>{' '}
            <strong>{counts.notes}</strong>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] col-span-2">
            <span className="text-[var(--text-muted)]">Encrypted Vault Notes:</span>{' '}
            <strong>{counts.vaultNotes}</strong>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            Confidential Vault notes are uploaded strictly as AES-256-GCM ciphertext. PINs and keys never leave your device.
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="text-xs text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl px-3 py-2"
          >
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={onSkip}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] border border-[var(--border-glass)] cursor-pointer disabled:opacity-50"
          >
            Keep Local Only
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleAction('migrate')}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] hover:opacity-90 border border-violet-500/35 cursor-pointer disabled:opacity-50"
          >
            {busy === 'migrate' ? 'Migrating...' : 'Migrate Now'}
          </button>
          <button
            type="button"
            autoFocus
            disabled={busy !== null}
            onClick={() => void handleAction('backup')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-lg hover:brightness-110 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{busy === 'backup' ? 'Backing up & Migrating...' : 'Backup JSON & Migrate'}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
