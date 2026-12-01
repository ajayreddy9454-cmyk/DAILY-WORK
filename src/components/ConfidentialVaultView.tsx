import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { NoteFolder, RichNote } from '../types';
import { NotebookView } from './NotebookView';

interface ConfidentialVaultViewProps {
  unlocked: boolean;
  folders: NoteFolder[];
  notes: RichNote[];
  autoLockMinutes: number;
  onUnlock: (pin: string) => Promise<boolean>;
  onLock: () => void;
  onSaveFolder: (folder: NoteFolder) => Promise<void>;
  onDeleteFolder: (folder: NoteFolder) => void;
  onSaveNote: (note: RichNote) => Promise<void>;
  onDeleteNote: (note: RichNote) => void;
}

export function ConfidentialVaultView({
  unlocked,
  folders,
  notes,
  autoLockMinutes,
  onUnlock,
  onLock,
  onSaveFolder,
  onDeleteFolder,
  onSaveNote,
  onDeleteNote,
}: ConfidentialVaultViewProps) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim() || verifying) return;
    setVerifying(true);
    setError('');
    try {
      const ok = await onUnlock(pin.trim());
      if (ok) {
        setPin('');
      } else {
        setError('Incorrect access PIN. Please try again.');
      }
    } finally {
      setVerifying(false);
    }
  };

  if (!unlocked) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center animate-fade-up px-4">
        <div className="glass-card-elevated rounded-3xl p-8 max-w-md w-full border border-amber-500/25 relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />

          <div className="relative text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-xl mb-5">
              <Lock className="w-8 h-8 text-white" />
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight">Confidential Vault</h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Protected with PBKDF2-SHA256 key derivation &amp; AES-256-GCM authenticated encryption.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4 relative">
            <div>
              <label
                htmlFor="vault-pin-input"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5"
              >
                Enter Access PIN
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-400" />
                <input
                  id="vault-pin-input"
                  type={showPin ? 'text' : 'password'}
                  autoFocus
                  autoComplete="off"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your private PIN..."
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] focus:border-amber-400 outline-none text-sm font-mono-num tracking-wider"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 text-xs font-medium text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl px-3.5 py-2.5"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={verifying || !pin.trim()}
              className="w-full py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
            >
              {verifying ? 'Deriving Key & Decrypting...' : 'Unlock Private Vault'}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)] pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Auto-locks after {autoLockMinutes} min of inactivity</span>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <NotebookView
      title="Confidential Vault"
      subtitle={`AES-256-GCM Encrypted • Auto-locks after ${autoLockMinutes} min of inactivity`}
      folders={folders}
      notes={notes}
      isConfidential
      onSaveFolder={onSaveFolder}
      onDeleteFolder={onDeleteFolder}
      onSaveNote={onSaveNote}
      onDeleteNote={onDeleteNote}
      onLockVault={onLock}
    />
  );
}
