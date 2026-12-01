import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppSettings,
  EncryptedRecord,
  NoteFolder,
  RichNote,
  TimetableEntry,
  TomorrowTask,
  VaultMeta,
} from '../types';
import { INITIAL_VAULT_META } from '../utils/crypto';
import {
  createDefaultIdeasFolders,
  createDefaultIdeasNotes,
  createDefaultTasks,
  DEFAULT_SETTINGS,
  DEFAULT_TIMETABLE,
} from './seed';

interface DailyWorkDB extends DBSchema {
  timetable: {
    key: string;
    value: TimetableEntry;
    indexes: { 'by-order': number };
  };
  tasks: {
    key: string;
    value: TomorrowTask;
    indexes: { 'by-dueDate': string };
  };
  ideas_folders: {
    key: string;
    value: NoteFolder;
  };
  ideas_notes: {
    key: string;
    value: RichNote;
    indexes: { 'by-folderId': string };
  };
  confidential_meta: {
    key: string;
    value: VaultMeta;
  };
  confidential_folders: {
    key: string;
    value: EncryptedRecord;
  };
  confidential_notes: {
    key: string;
    value: EncryptedRecord;
  };
  settings: {
    key: string;
    value: AppSettings;
  };
}

const DB_NAME = 'daily-work-os-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<DailyWorkDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<DailyWorkDB>> {
  if (!dbPromise) {
    dbPromise = openDB<DailyWorkDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('timetable')) {
          const store = db.createObjectStore('timetable', { keyPath: 'id' });
          store.createIndex('by-order', 'order');
        }
        if (!db.objectStoreNames.contains('tasks')) {
          const store = db.createObjectStore('tasks', { keyPath: 'id' });
          store.createIndex('by-dueDate', 'dueDate');
        }
        if (!db.objectStoreNames.contains('ideas_folders')) {
          db.createObjectStore('ideas_folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('ideas_notes')) {
          const store = db.createObjectStore('ideas_notes', { keyPath: 'id' });
          store.createIndex('by-folderId', 'folderId');
        }
        if (!db.objectStoreNames.contains('confidential_meta')) {
          db.createObjectStore('confidential_meta', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('confidential_folders')) {
          db.createObjectStore('confidential_folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('confidential_notes')) {
          db.createObjectStore('confidential_notes', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function initializeDatabase(): Promise<{
  settings: AppSettings;
  timetable: TimetableEntry[];
  tasks: TomorrowTask[];
  folders: NoteFolder[];
  notes: RichNote[];
  vaultMeta: VaultMeta;
}> {
  const db = await getDb();

  let settings = await db.get('settings', 'app-settings');
  if (!settings) {
    settings = { ...DEFAULT_SETTINGS, seeded: true };
    await db.put('settings', settings);

    const tx = db.transaction(
      ['timetable', 'tasks', 'ideas_folders', 'ideas_notes'],
      'readwrite'
    );
    for (const item of DEFAULT_TIMETABLE) {
      await tx.objectStore('timetable').put(item);
    }
    for (const task of createDefaultTasks()) {
      await tx.objectStore('tasks').put(task);
    }
    for (const folder of createDefaultIdeasFolders()) {
      await tx.objectStore('ideas_folders').put(folder);
    }
    for (const note of createDefaultIdeasNotes()) {
      await tx.objectStore('ideas_notes').put(note);
    }
    await tx.done;
  }

  let vaultMeta = await db.get('confidential_meta', 'vault-meta');
  if (!vaultMeta) {
    vaultMeta = INITIAL_VAULT_META;
    await db.put('confidential_meta', vaultMeta);
  }

  const [timetable, tasks, folders, notes] = await Promise.all([
    db.getAll('timetable'),
    db.getAll('tasks'),
    db.getAll('ideas_folders'),
    db.getAll('ideas_notes'),
  ]);

  timetable.sort((a, b) => a.order - b.order);

  return { settings, timetable, tasks, folders, notes, vaultMeta };
}

// Timetable CRUD
export async function saveTimetableEntry(entry: TimetableEntry): Promise<void> {
  const db = await getDb();
  await db.put('timetable', entry);
}

export async function saveAllTimetableEntries(entries: TimetableEntry[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('timetable', 'readwrite');
  await tx.store.clear();
  for (const entry of entries) {
    await tx.store.put(entry);
  }
  await tx.done;
}

export async function deleteTimetableEntry(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('timetable', id);
}

export async function resetTimetableToDefaults(): Promise<TimetableEntry[]> {
  const defaults = DEFAULT_TIMETABLE.map((item) => ({ ...item }));
  await saveAllTimetableEntries(defaults);
  return defaults;
}

// Tasks CRUD
export async function saveTask(task: TomorrowTask): Promise<void> {
  const db = await getDb();
  await db.put('tasks', task);
}

export async function deleteTask(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('tasks', id);
}

// Regular Ideas Folders & Notes CRUD
export async function saveIdeaFolder(folder: NoteFolder): Promise<void> {
  const db = await getDb();
  await db.put('ideas_folders', folder);
}

export async function deleteIdeaFolderAndNotes(folderId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['ideas_folders', 'ideas_notes'], 'readwrite');
  await tx.objectStore('ideas_folders').delete(folderId);
  const notes = await tx.objectStore('ideas_notes').index('by-folderId').getAll(folderId);
  for (const note of notes) {
    await tx.objectStore('ideas_notes').delete(note.id);
  }
  await tx.done;
}

export async function saveIdeaNote(note: RichNote): Promise<void> {
  const db = await getDb();
  await db.put('ideas_notes', note);
}

export async function deleteIdeaNote(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('ideas_notes', id);
}

// Confidential Vault Encrypted Storage
export async function getVaultMeta(): Promise<VaultMeta> {
  const db = await getDb();
  const meta = await db.get('confidential_meta', 'vault-meta');
  return meta ?? INITIAL_VAULT_META;
}

export async function saveVaultMeta(meta: VaultMeta): Promise<void> {
  const db = await getDb();
  await db.put('confidential_meta', meta);
}

export async function getAllEncryptedVaultFolders(): Promise<EncryptedRecord[]> {
  const db = await getDb();
  return db.getAll('confidential_folders');
}

export async function getAllEncryptedVaultNotes(): Promise<EncryptedRecord[]> {
  const db = await getDb();
  return db.getAll('confidential_notes');
}

export async function saveEncryptedVaultFolder(record: EncryptedRecord): Promise<void> {
  const db = await getDb();
  await db.put('confidential_folders', record);
}

export async function deleteEncryptedVaultFolder(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('confidential_folders', id);
}

export async function saveEncryptedVaultNote(record: EncryptedRecord): Promise<void> {
  const db = await getDb();
  await db.put('confidential_notes', record);
}

export async function deleteEncryptedVaultNote(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('confidential_notes', id);
}

export async function replaceAllEncryptedVaultRecords(
  meta: VaultMeta,
  folders: EncryptedRecord[],
  notes: EncryptedRecord[]
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ['confidential_meta', 'confidential_folders', 'confidential_notes'],
    'readwrite'
  );
  await tx.objectStore('confidential_meta').put(meta);
  await tx.objectStore('confidential_folders').clear();
  for (const f of folders) {
    await tx.objectStore('confidential_folders').put(f);
  }
  await tx.objectStore('confidential_notes').clear();
  for (const n of notes) {
    await tx.objectStore('confidential_notes').put(n);
  }
  await tx.done;
}

// Settings
export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.put('settings', settings);
}

// Export & Import (Regular workspace data; confidential vault is kept separate and optionally exported encrypted)
export interface WorkspaceBackup {
  app: 'DAILY WORK';
  version: number;
  exportedAt: string;
  timetable: TimetableEntry[];
  tasks: TomorrowTask[];
  ideasFolders: NoteFolder[];
  ideasNotes: RichNote[];
  settings: AppSettings;
  encryptedVault?: {
    meta: VaultMeta;
    folders: EncryptedRecord[];
    notes: EncryptedRecord[];
  };
}

export async function exportWorkspaceBackup(includeEncryptedVault: boolean): Promise<WorkspaceBackup> {
  const db = await getDb();
  const [timetable, tasks, ideasFolders, ideasNotes, settings] = await Promise.all([
    db.getAll('timetable'),
    db.getAll('tasks'),
    db.getAll('ideas_folders'),
    db.getAll('ideas_notes'),
    db.get('settings', 'app-settings'),
  ]);

  const backup: WorkspaceBackup = {
    app: 'DAILY WORK',
    version: 1,
    exportedAt: new Date().toISOString(),
    timetable: timetable.sort((a, b) => a.order - b.order),
    tasks,
    ideasFolders,
    ideasNotes,
    settings: settings ?? { ...DEFAULT_SETTINGS, seeded: true },
  };

  if (includeEncryptedVault) {
    const [meta, folders, notes] = await Promise.all([
      getVaultMeta(),
      getAllEncryptedVaultFolders(),
      getAllEncryptedVaultNotes(),
    ]);
    backup.encryptedVault = { meta, folders, notes };
  }

  return backup;
}

export async function importWorkspaceBackup(backup: WorkspaceBackup): Promise<void> {
  if (backup.app !== 'DAILY WORK' || !Array.isArray(backup.timetable)) {
    throw new Error('Invalid DAILY WORK backup file.');
  }

  const db = await getDb();
  const tx = db.transaction(
    ['timetable', 'tasks', 'ideas_folders', 'ideas_notes', 'settings'],
    'readwrite'
  );

  await tx.objectStore('timetable').clear();
  for (const item of backup.timetable) {
    await tx.objectStore('timetable').put(item);
  }

  await tx.objectStore('tasks').clear();
  for (const task of backup.tasks ?? []) {
    await tx.objectStore('tasks').put(task);
  }

  await tx.objectStore('ideas_folders').clear();
  for (const folder of backup.ideasFolders ?? []) {
    await tx.objectStore('ideas_folders').put(folder);
  }

  await tx.objectStore('ideas_notes').clear();
  for (const note of backup.ideasNotes ?? []) {
    await tx.objectStore('ideas_notes').put(note);
  }

  if (backup.settings) {
    await tx.objectStore('settings').put({ ...backup.settings, id: 'app-settings', seeded: true });
  }

  await tx.done;

  if (backup.encryptedVault?.meta) {
    await replaceAllEncryptedVaultRecords(
      backup.encryptedVault.meta,
      backup.encryptedVault.folders ?? [],
      backup.encryptedVault.notes ?? []
    );
  }
}
