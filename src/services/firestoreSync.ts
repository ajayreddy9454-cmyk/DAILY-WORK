import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  writeBatch,
  type DocumentReference,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  createDefaultIdeasFolders,
  createDefaultIdeasNotes,
  createDefaultTasks,
  DEFAULT_SETTINGS,
  DEFAULT_TIMETABLE,
} from '../db/seed';
import { INITIAL_VAULT_META } from '../utils/crypto';
import type {
  AppSettings,
  EncryptedRecord,
  NoteFolder,
  RichNote,
  SyncConflict,
  TimetableEntry,
  TomorrowTask,
  VaultMeta,
} from '../types';

export const MAX_BATCH_WRITES = 450;
export const MAX_FIRESTORE_DOC_BYTES = 950_000;

export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        result[k] = stripUndefined(v);
      }
    }
    return result as T;
  }
  return value;
}

export function checkFirestoreDocSize(docObj: unknown): { ok: boolean; bytes: number } {
  const json = JSON.stringify(stripUndefined(docObj));
  const bytes = new TextEncoder().encode(json).length;
  return { ok: bytes <= MAX_FIRESTORE_DOC_BYTES, bytes };
}

type BatchOp =
  | { type: 'set'; ref: DocumentReference; data: Record<string, unknown> }
  | { type: 'delete'; ref: DocumentReference };

export async function commitChunkedBatches(ops: BatchOp[]): Promise<void> {
  for (let i = 0; i < ops.length; i += MAX_BATCH_WRITES) {
    const chunk = ops.slice(i, i + MAX_BATCH_WRITES);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.type === 'set') {
        batch.set(op.ref, stripUndefined(op.data));
      } else {
        batch.delete(op.ref);
      }
    }
    await batch.commit();
  }
}

function userDoc(uid: string, ...segments: string[]): DocumentReference {
  return doc(db, 'users', uid, ...segments);
}

function userCol(uid: string, colName: string) {
  return collection(db, 'users', uid, colName);
}

export async function hasCloudWorkspace(uid: string): Promise<boolean> {
  const settingsSnap = await getDoc(userDoc(uid, 'meta', 'settings'));
  if (settingsSnap.exists()) return true;

  const [ttSnap, tasksSnap, foldersSnap, notesSnap, vaultMetaSnap] = await Promise.all([
    getDocs(userCol(uid, 'timetable')),
    getDocs(userCol(uid, 'tasks')),
    getDocs(userCol(uid, 'ideas_folders')),
    getDocs(userCol(uid, 'ideas_notes')),
    getDoc(userDoc(uid, 'vault_meta', 'meta')),
  ]);

  return (
    !ttSnap.empty ||
    !tasksSnap.empty ||
    !foldersSnap.empty ||
    !notesSnap.empty ||
    vaultMetaSnap.exists()
  );
}

export interface LocalWorkspacePayload {
  settings: AppSettings;
  timetable: TimetableEntry[];
  tasks: TomorrowTask[];
  folders: NoteFolder[];
  notes: RichNote[];
  vaultMeta: VaultMeta;
  vaultFolders: EncryptedRecord[];
  vaultNotes: EncryptedRecord[];
}

export async function migrateLocalToCloud(
  uid: string,
  payload: LocalWorkspacePayload
): Promise<void> {
  const now = new Date().toISOString();
  const ops: BatchOp[] = [];

  ops.push({
    type: 'set',
    ref: userDoc(uid, 'meta', 'settings'),
    data: {
      ...payload.settings,
      id: 'app-settings',
      updatedAt: payload.settings.updatedAt ?? now,
      migratedFromLocalAt: now,
    },
  });

  for (const entry of payload.timetable) {
    ops.push({
      type: 'set',
      ref: userDoc(uid, 'timetable', entry.id),
      data: { ...entry, updatedAt: entry.updatedAt ?? now },
    });
  }

  for (const task of payload.tasks) {
    ops.push({
      type: 'set',
      ref: userDoc(uid, 'tasks', task.id),
      data: { ...task },
    });
  }

  for (const folder of payload.folders) {
    ops.push({
      type: 'set',
      ref: userDoc(uid, 'ideas_folders', folder.id),
      data: { ...folder },
    });
  }

  for (const note of payload.notes) {
    const cleanNote = stripUndefined({ ...note });
    const size = checkFirestoreDocSize(cleanNote);
    if (!size.ok) {
      throw new Error(
        `Note "${note.title}" exceeds Firestore's 1 MiB limit (${Math.round(size.bytes / 1024)} KB).`
      );
    }
    ops.push({
      type: 'set',
      ref: userDoc(uid, 'ideas_notes', note.id),
      data: cleanNote,
    });
  }

  ops.push({
    type: 'set',
    ref: userDoc(uid, 'vault_meta', 'meta'),
    data: { ...payload.vaultMeta, id: 'vault-meta' },
  });

  for (const vf of payload.vaultFolders) {
    ops.push({
      type: 'set',
      ref: userDoc(uid, 'vault_folders', vf.id),
      data: { ...vf },
    });
  }

  for (const vn of payload.vaultNotes) {
    const size = checkFirestoreDocSize(vn);
    if (!size.ok) {
      throw new Error(
        `Encrypted vault note "${vn.id}" exceeds Firestore's 1 MiB limit (${Math.round(size.bytes / 1024)} KB).`
      );
    }
    ops.push({
      type: 'set',
      ref: userDoc(uid, 'vault_notes', vn.id),
      data: { ...vn },
    });
  }

  await commitChunkedBatches(ops);
}

/**
 * Seeds a brand-new user account with the default DAILY WORK timetable,
 * sample tasks, starter Ideas folders/notes, settings, and initial VaultMeta.
 */
export async function seedNewCloudAccount(
  uid: string,
  displayName?: string | null
): Promise<LocalWorkspacePayload> {
  const payload: LocalWorkspacePayload = {
    settings: {
      ...DEFAULT_SETTINGS,
      userName: displayName?.trim() || DEFAULT_SETTINGS.userName,
      seeded: true,
      updatedAt: new Date().toISOString(),
    },
    timetable: DEFAULT_TIMETABLE.map((item) => ({
      ...item,
      updatedAt: new Date().toISOString(),
    })),
    tasks: createDefaultTasks(),
    folders: createDefaultIdeasFolders(),
    notes: createDefaultIdeasNotes(),
    vaultMeta: { ...INITIAL_VAULT_META },
    vaultFolders: [],
    vaultNotes: [],
  };

  await migrateLocalToCloud(uid, payload);
  return payload;
}

export function reconcileByUpdatedAt<
  T extends { id: string; updatedAt?: string; title?: string; name?: string }
>(
  collectionName: SyncConflict['collection'],
  localItems: T[],
  cloudItems: T[]
): { merged: T[]; toUpload: T[]; conflicts: SyncConflict[] } {
  const localMap = new Map(localItems.map((i) => [i.id, i]));
  const cloudMap = new Map(cloudItems.map((i) => [i.id, i]));
  const allIds = new Set([...localMap.keys(), ...cloudMap.keys()]);

  const merged: T[] = [];
  const toUpload: T[] = [];
  const conflicts: SyncConflict[] = [];

  for (const id of allIds) {
    const local = localMap.get(id);
    const cloud = cloudMap.get(id);

    if (local && !cloud) {
      merged.push(local);
      toUpload.push(local);
    } else if (!local && cloud) {
      merged.push(cloud);
    } else if (local && cloud) {
      const localTs = local.updatedAt ?? '';
      const cloudTs = cloud.updatedAt ?? '';
      const sameContent =
        JSON.stringify(stripUndefined(local)) === JSON.stringify(stripUndefined(cloud));

      if (sameContent) {
        merged.push(cloud);
      } else if (localTs > cloudTs) {
        merged.push(local);
        toUpload.push(local);
        conflicts.push({
          id,
          collection: collectionName,
          label: local.title ?? local.name ?? id,
          localUpdatedAt: localTs || 'unknown',
          cloudUpdatedAt: cloudTs || 'unknown',
          localSnapshot: local,
          cloudSnapshot: cloud,
        });
      } else {
        merged.push(cloud);
        conflicts.push({
          id,
          collection: collectionName,
          label: cloud.title ?? cloud.name ?? id,
          localUpdatedAt: localTs || 'unknown',
          cloudUpdatedAt: cloudTs || 'unknown',
          localSnapshot: local,
          cloudSnapshot: cloud,
        });
      }
    }
  }

  return { merged, toUpload, conflicts };
}

// Per-entity Firestore writes
export async function cloudSaveSettings(uid: string, settings: AppSettings): Promise<void> {
  await setDoc(
    userDoc(uid, 'meta', 'settings'),
    stripUndefined({
      ...settings,
      id: 'app-settings',
      updatedAt: settings.updatedAt ?? new Date().toISOString(),
    })
  );
}

export async function cloudSaveTimetableEntry(
  uid: string,
  entry: TimetableEntry
): Promise<void> {
  await setDoc(
    userDoc(uid, 'timetable', entry.id),
    stripUndefined({ ...entry, updatedAt: entry.updatedAt ?? new Date().toISOString() })
  );
}

export async function cloudDeleteTimetableEntry(uid: string, id: string): Promise<void> {
  await deleteDoc(userDoc(uid, 'timetable', id));
}

export async function cloudSaveAllTimetable(
  uid: string,
  entries: TimetableEntry[],
  previousIds: string[]
): Promise<void> {
  const now = new Date().toISOString();
  const nextIds = new Set(entries.map((e) => e.id));
  const ops: BatchOp[] = [];

  for (const prevId of previousIds) {
    if (!nextIds.has(prevId)) {
      ops.push({ type: 'delete', ref: userDoc(uid, 'timetable', prevId) });
    }
  }
  for (const entry of entries) {
    ops.push({
      type: 'set',
      ref: userDoc(uid, 'timetable', entry.id),
      data: { ...entry, updatedAt: entry.updatedAt ?? now },
    });
  }
  await commitChunkedBatches(ops);
}

export async function cloudSaveTask(uid: string, task: TomorrowTask): Promise<void> {
  await setDoc(userDoc(uid, 'tasks', task.id), stripUndefined({ ...task }));
}

export async function cloudDeleteTask(uid: string, id: string): Promise<void> {
  await deleteDoc(userDoc(uid, 'tasks', id));
}

export async function cloudSaveIdeaFolder(uid: string, folder: NoteFolder): Promise<void> {
  await setDoc(userDoc(uid, 'ideas_folders', folder.id), stripUndefined({ ...folder }));
}

export async function cloudDeleteIdeaFolderAndNotes(
  uid: string,
  folderId: string,
  noteIdsInFolder: string[]
): Promise<void> {
  const ops: BatchOp[] = [
    { type: 'delete', ref: userDoc(uid, 'ideas_folders', folderId) },
    ...noteIdsInFolder.map(
      (nid): BatchOp => ({ type: 'delete', ref: userDoc(uid, 'ideas_notes', nid) })
    ),
  ];
  await commitChunkedBatches(ops);
}

export async function cloudSaveIdeaNote(uid: string, note: RichNote): Promise<void> {
  const clean = stripUndefined({ ...note });
  const size = checkFirestoreDocSize(clean);
  if (!size.ok) {
    throw new Error(
      `Note "${note.title}" is too large for cloud sync (${Math.round(size.bytes / 1024)} KB). Saved locally.`
    );
  }
  await setDoc(userDoc(uid, 'ideas_notes', note.id), clean);
}

export async function cloudDeleteIdeaNote(uid: string, id: string): Promise<void> {
  await deleteDoc(userDoc(uid, 'ideas_notes', id));
}

// Confidential Vault Cloud Operations (encrypted records only)
export async function cloudSaveVaultFolder(
  uid: string,
  record: EncryptedRecord
): Promise<void> {
  await setDoc(userDoc(uid, 'vault_folders', record.id), stripUndefined({ ...record }));
}

export async function cloudDeleteVaultFolder(uid: string, id: string): Promise<void> {
  await deleteDoc(userDoc(uid, 'vault_folders', id));
}

export async function cloudSaveVaultNote(
  uid: string,
  record: EncryptedRecord
): Promise<void> {
  const clean = stripUndefined({ ...record });
  const size = checkFirestoreDocSize(clean);
  if (!size.ok) {
    throw new Error(
      `Encrypted vault note exceeds Firestore's 1 MiB limit (${Math.round(size.bytes / 1024)} KB). Saved locally.`
    );
  }
  await setDoc(userDoc(uid, 'vault_notes', record.id), clean);
}

export async function cloudDeleteVaultNote(uid: string, id: string): Promise<void> {
  await deleteDoc(userDoc(uid, 'vault_notes', id));
}

/**
 * Safely rotates Vault PIN in Firestore:
 * 1. Validates sizes of all newly encrypted records.
 * 2. Writes & commits all new encrypted records + new VaultMeta.
 * 3. Reads back VaultMeta to verify cloud persistence succeeded before deleting any stale records.
 */
export async function syncVaultPinRotation(
  uid: string,
  newMeta: VaultMeta,
  newFolders: EncryptedRecord[],
  newNotes: EncryptedRecord[],
  staleFolderIds: string[] = [],
  staleNoteIds: string[] = []
): Promise<void> {
  for (const note of newNotes) {
    const size = checkFirestoreDocSize(note);
    if (!size.ok) {
      throw new Error(
        `Encrypted note "${note.id}" exceeds Firestore's 1 MiB limit; aborting cloud PIN rotation.`
      );
    }
  }

  const writeOps: BatchOp[] = [
    { type: 'set', ref: userDoc(uid, 'vault_meta', 'meta'), data: { ...newMeta } },
    ...newFolders.map(
      (f): BatchOp => ({ type: 'set', ref: userDoc(uid, 'vault_folders', f.id), data: { ...f } })
    ),
    ...newNotes.map(
      (n): BatchOp => ({ type: 'set', ref: userDoc(uid, 'vault_notes', n.id), data: { ...n } })
    ),
  ];

  await commitChunkedBatches(writeOps);

  // Verify newly written VaultMeta in Firestore before any cleanup
  const verifySnap = await getDoc(userDoc(uid, 'vault_meta', 'meta'));
  if (!verifySnap.exists() || verifySnap.data()?.verifierHash !== newMeta.verifierHash) {
    throw new Error('Cloud verification of rotated vault metadata failed.');
  }

  const deleteOps: BatchOp[] = [
    ...staleFolderIds.map(
      (id): BatchOp => ({ type: 'delete', ref: userDoc(uid, 'vault_folders', id) })
    ),
    ...staleNoteIds.map(
      (id): BatchOp => ({ type: 'delete', ref: userDoc(uid, 'vault_notes', id) })
    ),
  ];

  if (deleteOps.length > 0) {
    await commitChunkedBatches(deleteOps);
  }
}

export interface WorkspaceSnapshotHandlers {
  onSettings: (settings: AppSettings) => void;
  onTimetable: (entries: TimetableEntry[]) => void;
  onTasks: (tasks: TomorrowTask[]) => void;
  onFolders: (folders: NoteFolder[]) => void;
  onNotes: (notes: RichNote[]) => void;
  onVaultMeta: (meta: VaultMeta) => void;
  onVaultFolders: (records: EncryptedRecord[]) => void;
  onVaultNotes: (records: EncryptedRecord[]) => void;
  onPendingStateChange: (hasPendingWrites: boolean) => void;
  onError: (err: Error) => void;
}

export function subscribeUserWorkspace(
  uid: string,
  handlers: WorkspaceSnapshotHandlers
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      userDoc(uid, 'meta', 'settings'),
      (snap) => {
        handlers.onPendingStateChange(snap.metadata.hasPendingWrites);
        if (snap.exists()) handlers.onSettings(snap.data() as AppSettings);
      },
      (err) => handlers.onError(err)
    )
  );

  unsubs.push(
    onSnapshot(
      userCol(uid, 'timetable'),
      (snap) => {
        handlers.onPendingStateChange(snap.metadata.hasPendingWrites);
        const list = snap.docs
          .map((d) => d.data() as TimetableEntry)
          .sort((a, b) => a.order - b.order);
        handlers.onTimetable(list);
      },
      (err) => handlers.onError(err)
    )
  );

  unsubs.push(
    onSnapshot(
      userCol(uid, 'tasks'),
      (snap) => {
        handlers.onPendingStateChange(snap.metadata.hasPendingWrites);
        handlers.onTasks(snap.docs.map((d) => d.data() as TomorrowTask));
      },
      (err) => handlers.onError(err)
    )
  );

  unsubs.push(
    onSnapshot(
      userCol(uid, 'ideas_folders'),
      (snap) => {
        handlers.onPendingStateChange(snap.metadata.hasPendingWrites);
        handlers.onFolders(snap.docs.map((d) => d.data() as NoteFolder));
      },
      (err) => handlers.onError(err)
    )
  );

  unsubs.push(
    onSnapshot(
      userCol(uid, 'ideas_notes'),
      (snap) => {
        handlers.onPendingStateChange(snap.metadata.hasPendingWrites);
        handlers.onNotes(snap.docs.map((d) => d.data() as RichNote));
      },
      (err) => handlers.onError(err)
    )
  );

  unsubs.push(
    onSnapshot(
      userDoc(uid, 'vault_meta', 'meta'),
      (snap) => {
        if (snap.exists()) handlers.onVaultMeta(snap.data() as VaultMeta);
      },
      (err) => handlers.onError(err)
    )
  );

  unsubs.push(
    onSnapshot(
      userCol(uid, 'vault_folders'),
      (snap) => {
        handlers.onVaultFolders(snap.docs.map((d) => d.data() as EncryptedRecord));
      },
      (err) => handlers.onError(err)
    )
  );

  unsubs.push(
    onSnapshot(
      userCol(uid, 'vault_notes'),
      (snap) => {
        handlers.onVaultNotes(snap.docs.map((d) => d.data() as EncryptedRecord));
      },
      (err) => handlers.onError(err)
    )
  );

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}
