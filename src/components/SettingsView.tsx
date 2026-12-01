import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudOff,
  Download,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sun,
  Upload,
  UserCheck,
} from 'lucide-react';
import type { AccentTheme, AppSettings, SyncConflict, SyncStatus, ThemeMode } from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  userEmail?: string | null;
  syncStatus?: SyncStatus;
  syncError?: string | null;
  conflicts?: SyncConflict[];
  onDismissConflict?: (id: string) => void;
  onSignOut?: () => Promise<void> | void;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onChangeVaultPin: (currentPin: string, newPin: string) => Promise<boolean>;
  onExportBackup: (includeVault: boolean) => Promise<void>;
  onImportBackup: (file: File) => Promise<void>;
}

const ACCENTS: { id: AccentTheme; label: string; swatch: string }[] = [
  { id: 'aurora', label: 'Aurora Violet', swatch: 'from-violet-500 to-pink-500' },
  { id: 'ocean', label: 'Ocean Teal', swatch: 'from-sky-500 to-teal-400' },
  { id: 'rose', label: 'Neon Rose', swatch: 'from-pink-500 to-rose-500' },
  { id: 'emerald', label: 'Emerald Mint', swatch: 'from-emerald-500 to-cyan-500' },
];

export function SettingsView({
  settings,
  userEmail,
  syncStatus = 'synced',
  syncError,
  conflicts = [],
  onDismissConflict,
  onSignOut,
  onUpdateSettings,
  onChangeVaultPin,
  onExportBackup,
  onImportBackup,
}: SettingsViewProps) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [changingPin, setChangingPin] = useState(false);
  const [includeVaultInExport, setIncludeVaultInExport] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (newPin.trim().length < 4) {
      setPinMsg({ type: 'err', text: 'New PIN must be at least 4 characters.' });
      return;
    }
    if (newPin !== confirmPin) {
      setPinMsg({ type: 'err', text: 'New PIN and confirmation do not match.' });
      return;
    }
    setChangingPin(true);
    try {
      const ok = await onChangeVaultPin(currentPin.trim(), newPin.trim());
      if (ok) {
        setPinMsg({
          type: 'ok',
          text: 'Vault PIN updated and all confidential records re-encrypted.',
        });
        setCurrentPin('');
        setNewPin('');
        setConfirmPin('');
      } else {
        setPinMsg({ type: 'err', text: 'Current PIN is incorrect.' });
      }
    } finally {
      setChangingPin(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up max-w-4xl">
      <div className="glass-card rounded-3xl p-6">
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Settings &amp; OS Preferences</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Customize your theme, vault security, and local IndexedDB backups.
        </p>
      </div>

      {/* Account & Cloud Sync */}
      {userEmail && (
        <section className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 flex items-center justify-center shadow-lg shrink-0">
                <UserCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Signed In Account
                </div>
                <div className="text-sm font-bold mt-0.5">{userEmail}</div>
                <div className="mt-1 inline-flex items-center gap-1.5 text-xs">
                  {syncStatus === 'synced' && (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                      <Cloud className="w-3.5 h-3.5" /> Cloud Synced
                    </span>
                  )}
                  {syncStatus === 'syncing' && (
                    <span className="inline-flex items-center gap-1 text-sky-400 font-medium">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Syncing...
                    </span>
                  )}
                  {syncStatus === 'offline' && (
                    <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                      <CloudOff className="w-3.5 h-3.5" /> Offline — Saved Locally
                    </span>
                  )}
                  {syncStatus === 'error' && (
                    <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5" /> Sync Error (Local Data Safe)
                    </span>
                  )}
                </div>
              </div>
            </div>
            {onSignOut && (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/25 transition cursor-pointer self-start sm:self-center"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            )}
          </div>

          {syncError && (
            <div className="text-xs text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl px-3.5 py-2.5">
              {syncError}
            </div>
          )}

          {conflicts.length > 0 && (
            <div className="pt-3 border-t border-[var(--border-glass)] space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Preserved Sync Conflicts ({conflicts.length})
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                These items differed between local cache and cloud during sync. Both snapshots are preserved below for recovery.
              </p>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {conflicts.map((c) => (
                  <div
                    key={`${c.collection}-${c.id}`}
                    className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-amber-500/30 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate">
                        [{c.collection}] {c.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Local: {c.localUpdatedAt} • Cloud: {c.cloudUpdatedAt}
                      </div>
                    </div>
                    {onDismissConflict && (
                      <button
                        type="button"
                        onClick={() => onDismissConflict(c.id)}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold shrink-0 cursor-pointer"
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Appearance */}
      <section className="glass-card rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Palette className="w-5 h-5 text-violet-400" />
          <h2 className="text-lg font-bold">Appearance &amp; Identity</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
              Theme Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> },
                  { id: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
                  { id: 'system', label: 'System', icon: <Monitor className="w-4 h-4" /> },
                ] as { id: ThemeMode; label: string; icon: React.ReactNode }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void onUpdateSettings({ ...settings, theme: opt.id })}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    settings.theme === opt.id
                      ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white border-transparent shadow'
                      : 'bg-[var(--bg-subtle)] border-[var(--border-glass)]'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
              Display Name
            </label>
            <input
              type="text"
              value={settings.userName}
              onChange={(e) => void onUpdateSettings({ ...settings, userName: e.target.value })}
              placeholder="Your name"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Accent Palette
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {ACCENTS.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => void onUpdateSettings({ ...settings, accent: acc.id })}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  settings.accent === acc.id
                    ? 'border-violet-400 bg-violet-500/15'
                    : 'border-[var(--border-glass)] bg-[var(--bg-subtle)]'
                }`}
              >
                <span className={`w-4 h-4 rounded-full bg-gradient-to-br ${acc.swatch}`} />
                <span>{acc.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Vault Security */}
      <section className="glass-card rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-amber-400" />
          <h2 className="text-lg font-bold">Confidential Vault Security</h2>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Inactivity Auto-Lock Timeout
          </label>
          <select
            value={settings.vaultAutoLockMinutes}
            onChange={(e) =>
              void onUpdateSettings({
                ...settings,
                vaultAutoLockMinutes: Number(e.target.value),
              })
            }
            className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
          >
            <option value={1}>1 minute</option>
            <option value={2}>2 minutes</option>
            <option value={5}>5 minutes (Recommended)</option>
            <option value={10}>10 minutes</option>
            <option value={15}>15 minutes</option>
          </select>
        </div>

        <form onSubmit={handlePinSubmit} className="pt-3 border-t border-[var(--border-glass)] space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <KeyRound className="w-4 h-4 text-amber-400" />
            <span>Change Vault PIN</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="password"
              required
              autoComplete="off"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              placeholder="Current PIN"
              className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            />
            <input
              type="password"
              required
              autoComplete="off"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="New PIN (min 4 chars)"
              className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            />
            <input
              type="password"
              required
              autoComplete="off"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="Confirm New PIN"
              className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            />
          </div>
          {pinMsg && (
            <p className={`text-xs font-medium ${pinMsg.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
              {pinMsg.text}
            </p>
          )}
          <button
            type="submit"
            disabled={changingPin}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow cursor-pointer disabled:opacity-50"
          >
            {changingPin ? 'Re-encrypting Vault...' : 'Update PIN & Re-encrypt'}
          </button>
        </form>
      </section>

      {/* Backup & Restore */}
      <section className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold">Backup &amp; Restore (IndexedDB)</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Export your timetable, tasks, ideas, and optionally your encrypted vault ciphertext as a JSON backup.
        </p>

        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={includeVaultInExport}
            onChange={(e) => setIncludeVaultInExport(e.target.checked)}
            className="rounded"
          />
          <span>Include encrypted Confidential Vault records (remains AES-GCM encrypted)</span>
        </label>

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={() => void onExportBackup(includeVaultInExport)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Backup JSON</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void onImportBackup(file);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] border border-[var(--border-glass)] hover:opacity-90 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Import Backup JSON</span>
          </button>
        </div>
      </section>
    </div>
  );
}
