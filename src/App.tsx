import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  AlertTriangle,
  CalendarClock,
  ClipboardList,
  Cloud,
  CloudOff,
  LayoutDashboard,
  Lightbulb,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  Unlock,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { ConfidentialVaultView } from './components/ConfidentialVaultView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardView } from './components/DashboardView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { MigrationDialog } from './components/MigrationDialog';
import { NotebookView } from './components/NotebookView';
import { SettingsView } from './components/SettingsView';
import { TimetableView } from './components/TimetableView';
import { ToastContainer } from './components/ToastContainer';
import { TomorrowWorkView } from './components/TomorrowWorkView';
import {
  deleteEncryptedVaultFolder,
  deleteEncryptedVaultNote,
  deleteIdeaFolderAndNotes,
  deleteIdeaNote,
  deleteTask,
  deleteTimetableEntry,
  exportWorkspaceBackup,
  getAllEncryptedVaultFolders,
  getAllEncryptedVaultNotes,
  getVaultMeta,
  importWorkspaceBackup,
  initializeDatabase,
  replaceAllEncryptedVaultRecords,
  resetTimetableToDefaults,
  saveAllTimetableEntries,
  saveEncryptedVaultFolder,
  saveEncryptedVaultNote,
  saveIdeaFolder,
  saveIdeaNote,
  saveSettings,
  saveTask,
  saveTimetableEntry,
  saveVaultMeta,
  type WorkspaceBackup,
} from './db/database';
import { DEFAULT_SETTINGS } from './db/seed';
import { auth } from './firebase';
import {
  cloudDeleteIdeaFolderAndNotes,
  cloudDeleteIdeaNote,
  cloudDeleteTask,
  cloudDeleteTimetableEntry,
  cloudDeleteVaultFolder,
  cloudDeleteVaultNote,
  cloudSaveAllTimetable,
  cloudSaveIdeaFolder,
  cloudSaveIdeaNote,
  cloudSaveSettings,
  cloudSaveTask,
  cloudSaveTimetableEntry,
  cloudSaveVaultFolder,
  cloudSaveVaultNote,
  hasCloudWorkspace,
  migrateLocalToCloud,
  reconcileByUpdatedAt,
  seedNewCloudAccount,
  subscribeUserWorkspace,
  syncVaultPinRotation,
} from './services/firestoreSync';
import type {
  AppSettings,
  NavSection,
  NoteFolder,
  RichNote,
  SyncConflict,
  SyncStatus,
  TimetableEntry,
  ToastItem,
  TomorrowTask,
} from './types';
import {
  createVaultCredentials,
  decryptPayload,
  encryptPayload,
  verifyPinAndDeriveKey,
} from './utils/crypto';

const LAST_UID_STORAGE_KEY = 'daily-work-last-uid';

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  action: () => Promise<void> | void;
}

export function App() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [section, setSection] = useState<NavSection>('dashboard');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [tasks, setTasks] = useState<TomorrowTask[]>([]);
  const [ideasFolders, setIdeasFolders] = useState<NoteFolder[]>([]);
  const [ideasNotes, setIdeasNotes] = useState<RichNote[]>([]);
  const [selectedIdeaNoteId, setSelectedIdeaNoteId] = useState<string | null>(null);

  // Confidential Vault in-memory state (never persisted in plaintext)
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  const [vaultFolders, setVaultFolders] = useState<NoteFolder[]>([]);
  const [vaultNotes, setVaultNotes] = useState<RichNote[]>([]);

  // Cloud Sync & Migration state
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [migrationOpen, setMigrationOpen] = useState(false);
  const [migrationCounts, setMigrationCounts] = useState({
    timetable: 0,
    tasks: 0,
    folders: 0,
    notes: 0,
    vaultNotes: 0,
  });

  const [searchOpen, setSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);

  const inactivityTimerRef = useRef<number | null>(null);
  const vaultKeyRef = useRef<CryptoKey | null>(null);
  const timetableRef = useRef<TimetableEntry[]>([]);
  const tasksRef = useRef<TomorrowTask[]>([]);
  const foldersRef = useRef<NoteFolder[]>([]);
  const notesRef = useRef<RichNote[]>([]);
  const unsubSyncRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    vaultKeyRef.current = vaultKey;
  }, [vaultKey]);
  useEffect(() => {
    timetableRef.current = timetable;
  }, [timetable]);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);
  useEffect(() => {
    foldersRef.current = ideasFolders;
  }, [ideasFolders]);
  useEffect(() => {
    notesRef.current = ideasNotes;
  }, [ideasNotes]);

  const pushToast = useCallback(
    (message: string, type: ToastItem['type'] = 'success') => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev, { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Vault lock helper
  const lockVault = useCallback(
    (silent = false) => {
      setVaultKey(null);
      setVaultFolders([]);
      setVaultNotes([]);
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
        inactivityTimerRef.current = null;
      }
      if (!silent) {
        pushToast('Confidential Vault locked', 'info');
      }
    },
    [pushToast]
  );

  const clearInMemoryWorkspace = useCallback(() => {
    lockVault(true);
    setTimetable([]);
    setTasks([]);
    setIdeasFolders([]);
    setIdeasNotes([]);
    setSelectedIdeaNoteId(null);
    setConflicts([]);
    setSyncError(null);
    setMigrationOpen(false);
  }, [lockVault]);

  // Online / Offline status listeners
  useEffect(() => {
    const handleOnline = () => setSyncStatus('synced');
    const handleOffline = () => setSyncStatus('offline');
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Initialize IndexedDB
  useEffect(() => {
    initializeDatabase()
      .then((data) => {
        setSettings(data.settings);
        setTimetable(data.timetable);
        setTasks(data.tasks);
        setIdeasFolders(data.folders);
        setIdeasNotes(data.notes);
        setReady(true);
      })
      .catch((err) => {
        console.error('Failed to initialize database:', err);
        setReady(true);
      });
  }, []);

  // Cloud write wrapper: never loses local data on error/offline
  const runCloudWrite = useCallback(
    async (fn: () => Promise<void>) => {
      if (!user) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        await fn();
        setSyncStatus('synced');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Cloud sync failed. Saved locally.';
        setSyncStatus('error');
        setSyncError(msg);
        pushToast(msg, 'warning');
      }
    },
    [user, pushToast]
  );

  const startCloudSubscription = useCallback(
    (uid: string) => {
      if (unsubSyncRef.current) {
        unsubSyncRef.current();
        unsubSyncRef.current = null;
      }

      const unsub = subscribeUserWorkspace(uid, {
        onSettings: (cloudSettings) => {
          setSettings(cloudSettings);
          void saveSettings(cloudSettings);
        },
        onTimetable: (cloudList) => {
          const { merged, conflicts: nextConflicts } = reconcileByUpdatedAt(
            'timetable',
            timetableRef.current,
            cloudList
          );
          const sorted = merged.sort((a, b) => a.order - b.order);
          setTimetable(sorted);
          void saveAllTimetableEntries(sorted);
          if (nextConflicts.length > 0) {
            setConflicts((prev) => {
              const ids = new Set(prev.map((c) => `${c.collection}-${c.id}`));
              const added = nextConflicts.filter((c) => !ids.has(`${c.collection}-${c.id}`));
              return [...prev, ...added];
            });
          }
        },
        onTasks: (cloudTasks) => {
          const { merged, conflicts: nextConflicts } = reconcileByUpdatedAt(
            'tasks',
            tasksRef.current,
            cloudTasks
          );
          setTasks(merged);
          void Promise.all(merged.map((t) => saveTask(t)));
          if (nextConflicts.length > 0) {
            setConflicts((prev) => {
              const ids = new Set(prev.map((c) => `${c.collection}-${c.id}`));
              const added = nextConflicts.filter((c) => !ids.has(`${c.collection}-${c.id}`));
              return [...prev, ...added];
            });
          }
        },
        onFolders: (cloudFolders) => {
          const { merged, conflicts: nextConflicts } = reconcileByUpdatedAt(
            'ideas_folders',
            foldersRef.current,
            cloudFolders
          );
          setIdeasFolders(merged);
          void Promise.all(merged.map((f) => saveIdeaFolder(f)));
          if (nextConflicts.length > 0) {
            setConflicts((prev) => {
              const ids = new Set(prev.map((c) => `${c.collection}-${c.id}`));
              const added = nextConflicts.filter((c) => !ids.has(`${c.collection}-${c.id}`));
              return [...prev, ...added];
            });
          }
        },
        onNotes: (cloudNotes) => {
          const { merged, conflicts: nextConflicts } = reconcileByUpdatedAt(
            'ideas_notes',
            notesRef.current,
            cloudNotes
          );
          setIdeasNotes(merged);
          void Promise.all(merged.map((n) => saveIdeaNote(n)));
          if (nextConflicts.length > 0) {
            setConflicts((prev) => {
              const ids = new Set(prev.map((c) => `${c.collection}-${c.id}`));
              const added = nextConflicts.filter((c) => !ids.has(`${c.collection}-${c.id}`));
              return [...prev, ...added];
            });
          }
        },
        onVaultMeta: (cloudMeta) => {
          void saveVaultMeta(cloudMeta);
        },
        onVaultFolders: (encRecords) => {
          void Promise.all(encRecords.map((r) => saveEncryptedVaultFolder(r)));
          const activeKey = vaultKeyRef.current;
          if (activeKey) {
            void Promise.all(
              encRecords.map((r) => decryptPayload<NoteFolder>(r, activeKey))
            )
              .then(setVaultFolders)
              .catch(() => {
                /* Key may have rotated remotely; lock on next access */
              });
          }
        },
        onVaultNotes: (encRecords) => {
          void Promise.all(encRecords.map((r) => saveEncryptedVaultNote(r)));
          const activeKey = vaultKeyRef.current;
          if (activeKey) {
            void Promise.all(
              encRecords.map((r) => decryptPayload<RichNote>(r, activeKey))
            )
              .then(setVaultNotes)
              .catch(() => {
                /* Key may have rotated remotely */
              });
          }
        },
        onPendingStateChange: (hasPending) => {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            setSyncStatus('offline');
          } else {
            setSyncStatus(hasPending ? 'syncing' : 'synced');
          }
        },
        onError: (err) => {
          setSyncStatus('error');
          setSyncError(err.message);
        },
      });

      unsubSyncRef.current = unsub;
    },
    []
  );

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        if (unsubSyncRef.current) {
          unsubSyncRef.current();
          unsubSyncRef.current = null;
        }
        clearInMemoryWorkspace();
        setUser(null);
        setAuthLoading(false);
        return;
      }

      setUser(currentUser);
      setAuthLoading(false);

      const lastUid = localStorage.getItem(LAST_UID_STORAGE_KEY);
      const isDifferentUser = Boolean(lastUid && lastUid !== currentUser.uid);

      if (isDifferentUser) {
        // Never expose previous user's in-memory data or auto-migrate it to a new UID
        clearInMemoryWorkspace();
        try {
          const cloudExists = await hasCloudWorkspace(currentUser.uid);
          if (!cloudExists) {
            const seeded = await seedNewCloudAccount(currentUser.uid, currentUser.displayName);
            setSettings(seeded.settings);
            setTimetable(seeded.timetable);
            setTasks(seeded.tasks);
            setIdeasFolders(seeded.folders);
            setIdeasNotes(seeded.notes);
          }
          localStorage.setItem(LAST_UID_STORAGE_KEY, currentUser.uid);
          startCloudSubscription(currentUser.uid);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Unable to initialize cloud account.';
          setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
          setSyncError(msg);
        }
        return;
      }

      // Same user or first cloud sign-in on this device
      try {
        const localData = await initializeDatabase();
        setSettings(localData.settings);
        setTimetable(localData.timetable);
        setTasks(localData.tasks);
        setIdeasFolders(localData.folders);
        setIdeasNotes(localData.notes);

        const cloudExists = await hasCloudWorkspace(currentUser.uid);
        if (!cloudExists) {
          const encVaultNotes = await getAllEncryptedVaultNotes();
          setMigrationCounts({
            timetable: localData.timetable.length,
            tasks: localData.tasks.length,
            folders: localData.folders.length,
            notes: localData.notes.length,
            vaultNotes: encVaultNotes.length,
          });
          setMigrationOpen(true);
        } else {
          localStorage.setItem(LAST_UID_STORAGE_KEY, currentUser.uid);
          startCloudSubscription(currentUser.uid);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Cloud Firestore.';
        setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
        setSyncError(msg);
      }
    });

    return () => {
      unsubscribe();
      if (unsubSyncRef.current) {
        unsubSyncRef.current();
        unsubSyncRef.current = null;
      }
    };
  }, [clearInMemoryWorkspace, startCloudSubscription]);

  // Apply theme and accent to :root
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', settings.theme);
    }
    root.setAttribute('data-accent', settings.accent);
  }, [settings.theme, settings.accent]);

  // Global Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Inactivity auto-lock when vault is unlocked
  useEffect(() => {
    if (!vaultKey) return;

    const resetTimer = () => {
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      const ms = Math.max(1, settings.vaultAutoLockMinutes) * 60 * 1000;
      inactivityTimerRef.current = window.setTimeout(() => {
        lockVault(false);
      }, ms);
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
    };
  }, [vaultKey, settings.vaultAutoLockMinutes, lockVault]);

  // Unlock Confidential Vault
  const handleUnlockVault = async (pin: string): Promise<boolean> => {
    const meta = await getVaultMeta();
    const key = await verifyPinAndDeriveKey(pin, meta);
    if (!key) return false;

    const [encFolders, encNotes] = await Promise.all([
      getAllEncryptedVaultFolders(),
      getAllEncryptedVaultNotes(),
    ]);

    const decFolders = await Promise.all(
      encFolders.map((rec) => decryptPayload<NoteFolder>(rec, key))
    );
    const decNotes = await Promise.all(
      encNotes.map((rec) => decryptPayload<RichNote>(rec, key))
    );

    setVaultKey(key);
    setVaultFolders(decFolders);
    setVaultNotes(decNotes);
    pushToast('Confidential Vault unlocked', 'success');
    return true;
  };

  const handleChangeVaultPin = async (
    currentPin: string,
    newPin: string
  ): Promise<boolean> => {
    const currentMeta = await getVaultMeta();
    const oldKey = await verifyPinAndDeriveKey(currentPin, currentMeta);
    if (!oldKey) return false;

    const [encFolders, encNotes] = await Promise.all([
      getAllEncryptedVaultFolders(),
      getAllEncryptedVaultNotes(),
    ]);

    const decFolders = await Promise.all(
      encFolders.map((rec) => decryptPayload<NoteFolder>(rec, oldKey))
    );
    const decNotes = await Promise.all(
      encNotes.map((rec) => decryptPayload<RichNote>(rec, oldKey))
    );

    const { meta: newMeta, aesKey: newKey } = await createVaultCredentials(newPin);
    const reEncFolders = await Promise.all(
      decFolders.map((f) => encryptPayload(f.id, f, newKey))
    );
    const reEncNotes = await Promise.all(
      decNotes.map((n) => encryptPayload(n.id, n, newKey))
    );

    if (user) {
      await runCloudWrite(() =>
        syncVaultPinRotation(user.uid, newMeta, reEncFolders, reEncNotes)
      );
    }

    await replaceAllEncryptedVaultRecords(newMeta, reEncFolders, reEncNotes);

    if (vaultKey) {
      setVaultKey(newKey);
      setVaultFolders(decFolders);
      setVaultNotes(decNotes);
    }
    pushToast('Vault PIN updated & records re-encrypted', 'success');
    return true;
  };

  // Update Settings
  const handleUpdateSettings = async (next: AppSettings) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setSettings(stamped);
    await saveSettings(stamped);
    if (user) {
      void runCloudWrite(() => cloudSaveSettings(user.uid, stamped));
    }
  };

  // Timetable handlers
  const handleSaveTimetable = async (entry: TimetableEntry) => {
    const stamped = { ...entry, updatedAt: new Date().toISOString() };
    await saveTimetableEntry(stamped);
    setTimetable((prev) => {
      const exists = prev.some((e) => e.id === stamped.id);
      const updated = exists
        ? prev.map((e) => (e.id === stamped.id ? stamped : e))
        : [...prev, stamped];
      return updated.sort((a, b) => a.order - b.order);
    });
    if (user) {
      void runCloudWrite(() => cloudSaveTimetableEntry(user.uid, stamped));
    }
  };

  const handleReorderTimetable = async (nextEntries: TimetableEntry[]) => {
    const now = new Date().toISOString();
    const prevIds = timetable.map((e) => e.id);
    const stamped = nextEntries.map((e) => ({ ...e, updatedAt: now }));
    setTimetable(stamped);
    await saveAllTimetableEntries(stamped);
    if (user) {
      void runCloudWrite(() => cloudSaveAllTimetable(user.uid, stamped, prevIds));
    }
  };

  // Task handlers
  const handleSaveTask = async (task: TomorrowTask) => {
    await saveTask(task);
    setTasks((prev) => {
      const exists = prev.some((t) => t.id === task.id);
      return exists ? prev.map((t) => (t.id === task.id ? task : t)) : [task, ...prev];
    });
    if (user) {
      void runCloudWrite(() => cloudSaveTask(user.uid, task));
    }
  };

  const handleArchiveAllCompleted = async () => {
    const now = new Date().toISOString();
    const newlyArchived: TomorrowTask[] = [];
    const updated = tasks.map((t) => {
      if (t.completed && !t.archived) {
        const next = { ...t, archived: true, updatedAt: now };
        newlyArchived.push(next);
        return next;
      }
      return t;
    });
    setTasks(updated);
    await Promise.all(newlyArchived.map((t) => saveTask(t)));
    if (user && newlyArchived.length > 0) {
      void runCloudWrite(() => Promise.all(newlyArchived.map((t) => cloudSaveTask(user.uid, t))).then(() => undefined));
    }
    pushToast('Completed tasks archived', 'success');
  };

  // Ideas handlers
  const handleSaveIdeaFolder = async (folder: NoteFolder) => {
    await saveIdeaFolder(folder);
    setIdeasFolders((prev) => {
      const exists = prev.some((f) => f.id === folder.id);
      return exists ? prev.map((f) => (f.id === folder.id ? folder : f)) : [...prev, folder];
    });
    if (user) {
      void runCloudWrite(() => cloudSaveIdeaFolder(user.uid, folder));
    }
  };

  const handleSaveIdeaNote = async (note: RichNote) => {
    await saveIdeaNote(note);
    setIdeasNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id);
      return exists ? prev.map((n) => (n.id === note.id ? note : n)) : [note, ...prev];
    });
    if (user) {
      void runCloudWrite(() => cloudSaveIdeaNote(user.uid, note));
    }
  };

  // Encrypted Vault handlers
  const handleSaveVaultFolder = async (folder: NoteFolder) => {
    if (!vaultKey) return;
    const enc = await encryptPayload(folder.id, folder, vaultKey);
    await saveEncryptedVaultFolder(enc);
    setVaultFolders((prev) => {
      const exists = prev.some((f) => f.id === folder.id);
      return exists ? prev.map((f) => (f.id === folder.id ? folder : f)) : [...prev, folder];
    });
    if (user) {
      void runCloudWrite(() => cloudSaveVaultFolder(user.uid, enc));
    }
  };

  const handleSaveVaultNote = async (note: RichNote) => {
    if (!vaultKey) return;
    const enc = await encryptPayload(note.id, note, vaultKey);
    await saveEncryptedVaultNote(enc);
    setVaultNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id);
      return exists ? prev.map((n) => (n.id === note.id ? note : n)) : [note, ...prev];
    });
    if (user) {
      void runCloudWrite(() => cloudSaveVaultNote(user.uid, enc));
    }
  };

  // Backup Export / Import
  const handleExportBackup = async (includeVault: boolean) => {
    const backup = await exportWorkspaceBackup(includeVault);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-work-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Backup exported successfully', 'success');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkspaceBackup;
      await importWorkspaceBackup(parsed);
      const refreshed = await initializeDatabase();
      setSettings(refreshed.settings);
      setTimetable(refreshed.timetable);
      setTasks(refreshed.tasks);
      setIdeasFolders(refreshed.folders);
      setIdeasNotes(refreshed.notes);
      lockVault(true);
      pushToast('Backup imported locally', 'success');
    } catch {
      pushToast('Failed to import backup file', 'error');
    }
  };

  const executeMigration = async () => {
    if (!user) return;
    const [localData, vaultMeta, vaultF, vaultN] = await Promise.all([
      initializeDatabase(),
      getVaultMeta(),
      getAllEncryptedVaultFolders(),
      getAllEncryptedVaultNotes(),
    ]);
    await migrateLocalToCloud(user.uid, {
      settings: localData.settings,
      timetable: localData.timetable,
      tasks: localData.tasks,
      folders: localData.folders,
      notes: localData.notes,
      vaultMeta,
      vaultFolders: vaultF,
      vaultNotes: vaultN,
    });
    localStorage.setItem(LAST_UID_STORAGE_KEY, user.uid);
    setMigrationOpen(false);
    startCloudSubscription(user.uid);
    pushToast('Local workspace migrated to Cloud Firestore', 'success');
  };

  const handleSignOut = async () => {
    if (unsubSyncRef.current) {
      unsubSyncRef.current();
      unsubSyncRef.current = null;
    }
    clearInMemoryWorkspace();
    await signOut(auth);
    pushToast('Signed out successfully', 'info');
  };

  const navItems: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'timetable', label: 'My Timetable', icon: <CalendarClock className="w-5 h-5" /> },
    { id: 'tomorrow', label: "Tomorrow's Work", icon: <ClipboardList className="w-5 h-5" /> },
    { id: 'ideas', label: 'My Ideas', icon: <Lightbulb className="w-5 h-5" /> },
    {
      id: 'confidential',
      label: 'Confidential',
      icon: vaultKey ? <Unlock className="w-5 h-5 text-amber-400" /> : <Lock className="w-5 h-5" />,
    },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
  ];

  if (!ready || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="app-backdrop" />
        <div className="glass-card rounded-2xl px-6 py-4 text-sm font-semibold">
          Booting DAILY WORK OS...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const syncBadge = (
    <span
      title={syncError ?? undefined}
      className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
        syncStatus === 'synced'
          ? 'text-emerald-400'
          : syncStatus === 'syncing'
          ? 'text-sky-400'
          : syncStatus === 'offline'
          ? 'text-amber-400'
          : 'text-rose-400'
      }`}
    >
      {syncStatus === 'synced' && <Cloud className="w-3.5 h-3.5" />}
      {syncStatus === 'syncing' && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
      {syncStatus === 'offline' && <CloudOff className="w-3.5 h-3.5" />}
      {syncStatus === 'error' && <AlertTriangle className="w-3.5 h-3.5" />}
      <span className="capitalize">{syncStatus}</span>
    </span>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <div className="app-backdrop" />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col justify-between p-4 sticky top-0 h-screen">
        <div className="glass-card rounded-3xl p-4 h-full flex flex-col justify-between">
          <div>
            {/* Brand */}
            <div className="flex items-center justify-between gap-2 px-2 py-2 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-600 via-pink-500 to-teal-400 flex items-center justify-center shadow-lg">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="font-display font-extrabold text-lg tracking-tight">DAILY WORK</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Personal Digital OS</div>
                </div>
              </div>
              {syncBadge}
            </div>

            {/* Search button */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] text-xs text-[var(--text-secondary)] hover:border-violet-400/40 transition mb-4 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="w-3.5 h-3.5" />
                <span>Quick Search...</span>
              </span>
              <kbd className="px-1.5 py-0.5 rounded bg-black/20 text-[10px] font-mono-num">
                Ctrl+K
              </kbd>
            </button>

            {/* Nav Links */}
            <nav aria-label="Main navigation" className="space-y-1.5">
              {navItems.map((item) => {
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-lg'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Quick Theme Toggle & Sign Out */}
          <div className="pt-4 border-t border-[var(--border-glass)] space-y-2.5 px-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-muted)] font-medium">Theme</span>
              <button
                type="button"
                onClick={() =>
                  void handleUpdateSettings({
                    ...settings,
                    theme: settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                aria-label="Toggle dark or light theme"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] border border-[var(--border-glass)] cursor-pointer"
              >
                {settings.theme === 'light' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-violet-400" />
                    <span>Dark</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Light</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[var(--text-muted)] truncate" title={user.email ?? ''}>
                {user.email}
              </span>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title="Sign Out"
                aria-label="Sign Out"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/25 transition cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-30 px-4 pt-3 pb-2">
        <div className="glass-card rounded-2xl px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 via-pink-500 to-teal-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-extrabold text-base tracking-tight">DAILY WORK</span>
            {syncBadge}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Global search"
              className="p-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                void handleUpdateSettings({
                  ...settings,
                  theme: settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              aria-label="Toggle theme"
              className="p-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] cursor-pointer"
            >
              {settings.theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              title="Sign Out"
              className="p-2 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/25 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-6 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
        {section === 'dashboard' && (
          <DashboardView
            userName={settings.userName || 'Ajay'}
            timetable={timetable}
            tasks={tasks}
            folders={ideasFolders}
            notes={ideasNotes}
            vaultUnlocked={Boolean(vaultKey)}
            onNavigate={setSection}
            onOpenSearch={() => setSearchOpen(true)}
          />
        )}

        {section === 'timetable' && (
          <TimetableView
            entries={timetable}
            onSaveEntry={handleSaveTimetable}
            onReorder={handleReorderTimetable}
            onDeleteEntry={(entry) =>
              setConfirmState({
                title: 'Delete schedule block?',
                description: `Remove "${entry.title}" (${entry.startTime} – ${entry.endTime}) from your timetable?`,
                action: async () => {
                  await deleteTimetableEntry(entry.id);
                  setTimetable((prev) => prev.filter((e) => e.id !== entry.id));
                  void runCloudWrite(() => cloudDeleteTimetableEntry(user.uid, entry.id));
                  pushToast('Schedule block deleted', 'info');
                },
              })
            }
            onResetDefaults={() =>
              setConfirmState({
                title: 'Reset timetable to defaults?',
                description:
                  'This will replace your current timetable blocks with the default DAILY WORK schedule.',
                confirmLabel: 'Reset Schedule',
                danger: false,
                action: async () => {
                  const prevIds = timetable.map((e) => e.id);
                  const defaults = await resetTimetableToDefaults();
                  setTimetable(defaults);
                  void runCloudWrite(() => cloudSaveAllTimetable(user.uid, defaults, prevIds));
                  pushToast('Timetable reset to default schedule', 'success');
                },
              })
            }
          />
        )}

        {section === 'tomorrow' && (
          <TomorrowWorkView
            tasks={tasks}
            onSaveTask={handleSaveTask}
            onArchiveAllCompleted={handleArchiveAllCompleted}
            onDeleteTask={(task) =>
              setConfirmState({
                title: 'Delete task?',
                description: `Permanently delete "${task.title}"?`,
                action: async () => {
                  await deleteTask(task.id);
                  setTasks((prev) => prev.filter((t) => t.id !== task.id));
                  void runCloudWrite(() => cloudDeleteTask(user.uid, task.id));
                  pushToast('Task deleted', 'info');
                },
              })
            }
          />
        )}

        {section === 'ideas' && (
          <NotebookView
            title="My Ideas"
            subtitle="Creative digital notebook with unlimited folders, rich text colors, and autosave."
            folders={ideasFolders}
            notes={ideasNotes}
            initialSelectedNoteId={selectedIdeaNoteId}
            onSaveFolder={handleSaveIdeaFolder}
            onSaveNote={handleSaveIdeaNote}
            onDeleteFolder={(folder) =>
              setConfirmState({
                title: `Delete folder "${folder.name}"?`,
                description: 'All notes inside this folder will also be permanently deleted.',
                action: async () => {
                  const noteIds = ideasNotes
                    .filter((n) => n.folderId === folder.id)
                    .map((n) => n.id);
                  await deleteIdeaFolderAndNotes(folder.id);
                  setIdeasFolders((prev) => prev.filter((f) => f.id !== folder.id));
                  setIdeasNotes((prev) => prev.filter((n) => n.folderId !== folder.id));
                  void runCloudWrite(() =>
                    cloudDeleteIdeaFolderAndNotes(user.uid, folder.id, noteIds)
                  );
                  pushToast('Folder deleted', 'info');
                },
              })
            }
            onDeleteNote={(note) =>
              setConfirmState({
                title: 'Delete note?',
                description: `Permanently delete "${note.title}"?`,
                action: async () => {
                  await deleteIdeaNote(note.id);
                  setIdeasNotes((prev) => prev.filter((n) => n.id !== note.id));
                  void runCloudWrite(() => cloudDeleteIdeaNote(user.uid, note.id));
                  pushToast('Note deleted', 'info');
                },
              })
            }
          />
        )}

        {section === 'confidential' && (
          <ConfidentialVaultView
            unlocked={Boolean(vaultKey)}
            folders={vaultFolders}
            notes={vaultNotes}
            autoLockMinutes={settings.vaultAutoLockMinutes}
            onUnlock={handleUnlockVault}
            onLock={() => lockVault(false)}
            onSaveFolder={handleSaveVaultFolder}
            onSaveNote={handleSaveVaultNote}
            onDeleteFolder={(folder) =>
              setConfirmState({
                title: `Delete private folder "${folder.name}"?`,
                description: 'All encrypted notes inside this folder will be permanently deleted.',
                action: async () => {
                  await deleteEncryptedVaultFolder(folder.id);
                  const toRemove = vaultNotes.filter((n) => n.folderId === folder.id);
                  await Promise.all(toRemove.map((n) => deleteEncryptedVaultNote(n.id)));
                  setVaultFolders((prev) => prev.filter((f) => f.id !== folder.id));
                  setVaultNotes((prev) => prev.filter((n) => n.folderId !== folder.id));
                  void runCloudWrite(async () => {
                    await cloudDeleteVaultFolder(user.uid, folder.id);
                    await Promise.all(toRemove.map((n) => cloudDeleteVaultNote(user.uid, n.id)));
                  });
                  pushToast('Private folder deleted', 'info');
                },
              })
            }
            onDeleteNote={(note) =>
              setConfirmState({
                title: 'Delete private note?',
                description: `Permanently delete encrypted note "${note.title}"?`,
                action: async () => {
                  await deleteEncryptedVaultNote(note.id);
                  setVaultNotes((prev) => prev.filter((n) => n.id !== note.id));
                  void runCloudWrite(() => cloudDeleteVaultNote(user.uid, note.id));
                  pushToast('Private note deleted', 'info');
                },
              })
            }
          />
        )}

        {section === 'settings' && (
          <SettingsView
            settings={settings}
            userEmail={user.email}
            syncStatus={syncStatus}
            syncError={syncError}
            conflicts={conflicts}
            onDismissConflict={(id) =>
              setConflicts((prev) => prev.filter((c) => c.id !== id))
            }
            onSignOut={handleSignOut}
            onUpdateSettings={handleUpdateSettings}
            onChangeVaultPin={handleChangeVaultPin}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 p-2 bg-[var(--bg-canvas)]/80 backdrop-blur-xl border-t border-[var(--border-glass)]"
      >
        <div className="grid grid-cols-6 gap-1">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-semibold transition cursor-pointer ${
                  active
                    ? 'text-white bg-gradient-to-r from-violet-600 to-blue-600'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {item.icon}
                <span className="mt-0.5 truncate max-w-full px-1">
                  {item.label.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Search Modal */}
      <GlobalSearchModal
        open={searchOpen}
        timetable={timetable}
        tasks={tasks}
        notes={ideasNotes}
        onClose={() => setSearchOpen(false)}
        onSelectResult={(targetSection, noteId) => {
          if (noteId) setSelectedIdeaNoteId(noteId);
          setSection(targetSection);
        }}
      />

      {/* Safe Cloud Migration Dialog */}
      <MigrationDialog
        open={migrationOpen}
        counts={migrationCounts}
        onBackupAndMigrate={async () => {
          await handleExportBackup(true);
          await executeMigration();
        }}
        onMigrateOnly={executeMigration}
        onSkip={() => {
          localStorage.setItem(LAST_UID_STORAGE_KEY, user.uid);
          setMigrationOpen(false);
          startCloudSubscription(user.uid);
          pushToast('Local data kept offline; cloud sync active for new changes', 'info');
        }}
      />

      {/* Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger ?? true}
        onConfirm={() => {
          const act = confirmState?.action;
          setConfirmState(null);
          if (act) void act();
        }}
        onCancel={() => setConfirmState(null)}
      />

      {/* Toast Notifications */}
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
