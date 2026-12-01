export type NavSection =
  | 'dashboard'
  | 'timetable'
  | 'tomorrow'
  | 'ideas'
  | 'confidential'
  | 'settings';

export type TimetableCategory = 'study' | 'project' | 'practice' | 'break' | 'custom';

export interface TimetableEntry {
  id: string;
  title: string;
  startTime: string; // e.g. "9:30 AM"
  endTime: string;   // e.g. "12:20 PM"
  category: TimetableCategory;
  color: string;     // purple | blue | pink | teal | amber | emerald
  notes?: string;
  completed: boolean;
  order: number;
  updatedAt?: string;
}

export type TaskPriority = 'High' | 'Medium' | 'Low';

export interface TomorrowTask {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string;      // YYYY-MM-DD
  reminderTime?: string; // HH:mm
  completed: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NoteFolder {
  id: string;
  name: string;
  color: string;
  icon?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RichNote {
  id: string;
  folderId: string;
  title: string;
  contentHtml: string;
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedRecord {
  id: string;
  iv: string;         // base64 96-bit IV
  ciphertext: string; // base64 AES-GCM ciphertext
  updatedAt: string;
}

export interface VaultMeta {
  id: 'vault-meta';
  salt: string;         // base64 16-byte salt
  verifierHash: string; // base64 PBKDF2-SHA256 verification hash
  iterations: number;
  updatedAt: string;
}

export type ThemeMode = 'dark' | 'light' | 'system';
export type AccentTheme = 'aurora' | 'ocean' | 'rose' | 'emerald';

export interface AppSettings {
  id: 'app-settings';
  theme: ThemeMode;
  accent: AccentTheme;
  vaultAutoLockMinutes: number;
  userName: string;
  seeded: boolean;
  updatedAt?: string;
  migratedFromLocalAt?: string;
}

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'error';

export interface SyncConflict {
  id: string;
  collection: 'timetable' | 'tasks' | 'ideas_folders' | 'ideas_notes' | 'settings';
  label: string;
  localUpdatedAt: string;
  cloudUpdatedAt: string;
  localSnapshot: unknown;
  cloudSnapshot: unknown;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
}
