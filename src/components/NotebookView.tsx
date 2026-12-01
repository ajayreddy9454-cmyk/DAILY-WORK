import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Edit2,
  FileText,
  Folder,
  FolderPlus,
  Lock,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { NoteFolder, RichNote } from '../types';
import { stripHtmlToText } from '../utils/sanitize';
import { RichTextEditor } from './RichTextEditor';

interface NotebookViewProps {
  title: string;
  subtitle: string;
  folders: NoteFolder[];
  notes: RichNote[];
  isConfidential?: boolean;
  initialSelectedNoteId?: string | null;
  onSaveFolder: (folder: NoteFolder) => Promise<void>;
  onDeleteFolder: (folder: NoteFolder) => void;
  onSaveNote: (note: RichNote) => Promise<void>;
  onDeleteNote: (note: RichNote) => void;
  onLockVault?: () => void;
}

const FOLDER_COLORS = ['purple', 'blue', 'pink', 'teal', 'amber', 'emerald'];

const FOLDER_GRADIENT: Record<string, string> = {
  purple: 'from-violet-500/25 to-purple-500/10 border-violet-500/35',
  blue: 'from-blue-500/25 to-cyan-500/10 border-blue-500/35',
  pink: 'from-pink-500/25 to-rose-500/10 border-pink-500/35',
  teal: 'from-teal-500/25 to-emerald-500/10 border-teal-500/35',
  amber: 'from-amber-500/25 to-orange-500/10 border-amber-500/35',
  emerald: 'from-emerald-500/25 to-green-500/10 border-emerald-500/35',
};

const FOLDER_ICON_COLOR: Record<string, string> = {
  purple: 'text-violet-400',
  blue: 'text-blue-400',
  pink: 'text-pink-400',
  teal: 'text-teal-400',
  amber: 'text-amber-400',
  emerald: 'text-emerald-400',
};

export function NotebookView({
  title,
  subtitle,
  folders,
  notes,
  isConfidential = false,
  initialSelectedNoteId,
  onSaveFolder,
  onDeleteFolder,
  onSaveNote,
  onDeleteNote,
  onLockVault,
}: NotebookViewProps) {
  const [viewMode, setViewMode] = useState<'folders' | 'folder' | 'editor'>(() => {
    if (initialSelectedNoteId) return 'editor';
    return 'folders';
  });

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(() => {
    if (initialSelectedNoteId) {
      const target = notes.find((n) => n.id === initialSelectedNoteId);
      if (target) return target.folderId;
    }
    return null;
  });

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    initialSelectedNoteId ?? null
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Sync if user navigates via Global Search to a specific note
  useEffect(() => {
    if (initialSelectedNoteId) {
      const target = notes.find((n) => n.id === initialSelectedNoteId);
      if (target) {
        setSelectedFolderId(target.folderId);
        setSelectedNoteId(target.id);
        setViewMode('editor');
      }
    }
  }, [initialSelectedNoteId, notes]);

  // If the currently open note or folder gets deleted, fall back gracefully
  const activeFolder = folders.find((f) => f.id === selectedFolderId) ?? null;
  const activeNote = notes.find((n) => n.id === selectedNoteId) ?? null;

  useEffect(() => {
    if (viewMode === 'editor' && !activeNote) {
      setViewMode(activeFolder ? 'folder' : 'folders');
    } else if (viewMode === 'folder' && !activeFolder) {
      setViewMode('folders');
    }
  }, [viewMode, activeFolder, activeNote]);

  const folderNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = notes.filter((n) => {
      if (viewMode === 'folder' && activeFolder && n.folderId !== activeFolder.id) {
        return false;
      }
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        stripHtmlToText(n.contentHtml).toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [notes, viewMode, activeFolder, searchQuery]);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const folder: NoteFolder = {
      id: `${isConfidential ? 'cf' : 'folder'}-${crypto.randomUUID()}`,
      name: trimmed,
      color: FOLDER_COLORS[folders.length % FOLDER_COLORS.length],
      createdAt: now,
      updatedAt: now,
    };
    await onSaveFolder(folder);
    setNewFolderName('');
    setShowNewFolderInput(false);
    setSelectedFolderId(folder.id);
    setViewMode('folder');
  };

  const handleRenameFolder = async (folder: NoteFolder) => {
    const trimmed = renameValue.trim();
    setRenamingFolderId(null);
    if (!trimmed || trimmed === folder.name) return;
    await onSaveFolder({
      ...folder,
      name: trimmed,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCreateNote = async (targetFolderId?: string) => {
    let folderId = targetFolderId ?? activeFolder?.id ?? folders[0]?.id;
    if (!folderId) {
      const now = new Date().toISOString();
      const defaultFolder: NoteFolder = {
        id: `${isConfidential ? 'cf' : 'folder'}-${crypto.randomUUID()}`,
        name: isConfidential ? 'Private Records' : 'General Ideas',
        color: 'purple',
        createdAt: now,
        updatedAt: now,
      };
      await onSaveFolder(defaultFolder);
      folderId = defaultFolder.id;
    }

    const now = new Date().toISOString();
    const note: RichNote = {
      id: `${isConfidential ? 'cn' : 'note'}-${crypto.randomUUID()}`,
      folderId,
      title: 'Untitled Note',
      contentHtml: '<p></p>',
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    await onSaveNote(note);
    setSelectedFolderId(folderId);
    setSelectedNoteId(note.id);
    setViewMode('editor');
  };

  // LEVEL 3: FULL-SCREEN TEXT EDITOR
  if (viewMode === 'editor' && activeNote) {
    const noteFolder = folders.find((f) => f.id === activeNote.folderId);
    return (
      <RichTextEditor
        note={activeNote}
        folderName={noteFolder?.name}
        fullScreen
        onBack={() => {
          setSelectedFolderId(activeNote.folderId);
          setViewMode('folder');
        }}
        onCreateNewNote={() => void handleCreateNote(activeNote.folderId)}
        onSave={onSaveNote}
        onDelete={onDeleteNote}
        isConfidential={isConfidential}
      />
    );
  }

  // LEVEL 2: DEDICATED FULL-SCREEN FOLDER NOTES VIEW
  if (viewMode === 'folder' && activeFolder) {
    const iconColor = FOLDER_ICON_COLOR[activeFolder.color] ?? 'text-violet-400';
    return (
      <div className="space-y-6 animate-fade-up">
        {/* Folder Header */}
        <div className="glass-card rounded-3xl p-5 md:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setViewMode('folders');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] hover:opacity-90 border border-[var(--border-glass)] transition cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Folders</span>
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <Folder className={`w-6 h-6 shrink-0 ${iconColor}`} />
              <div className="min-w-0">
                <h1 className="text-xl md:text-2xl font-extrabold tracking-tight truncate">
                  {activeFolder.name}
                </h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  {folderNotes.length} {folderNotes.length === 1 ? 'note' : 'notes'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search in folder..."
                aria-label="Search notes in folder"
                className="pl-9 pr-3 py-2 rounded-xl text-xs bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none focus:border-violet-400 w-44 sm:w-56"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleCreateNote(activeFolder.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-lg hover:brightness-110 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Note</span>
            </button>

            {isConfidential && onLockVault && (
              <button
                type="button"
                onClick={onLockVault}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg hover:brightness-110 transition cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Vault</span>
              </button>
            )}
          </div>
        </div>

        {/* Notes Grid */}
        {folderNotes.length === 0 ? (
          <div className="glass-card rounded-3xl p-12 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-teal-500/25 to-violet-500/25 border border-white/10 flex items-center justify-center mb-4">
              <FileText className="w-7 h-7 text-teal-400" />
            </div>
            <h2 className="text-lg font-bold">
              {searchQuery ? 'No matching notes' : 'This folder is empty'}
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-md mx-auto">
              {searchQuery
                ? 'Try another search keyword.'
                : 'Start writing your first idea in a full-screen distraction-free canvas.'}
            </p>
            {!searchQuery && (
              <button
                type="button"
                onClick={() => void handleCreateNote(activeFolder.id)}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-lg hover:brightness-110 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Note</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {folderNotes.map((note) => {
              const snippet = stripHtmlToText(note.contentHtml).slice(0, 140);
              return (
                <div
                  key={note.id}
                  onClick={() => {
                    setSelectedNoteId(note.id);
                    setViewMode('editor');
                  }}
                  className={`group glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:border-teal-400/45 transition-all cursor-pointer ${
                    selectedNoteId === note.id ? 'border-teal-400/50' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold tracking-tight line-clamp-1">
                        {note.title}
                      </h3>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void onSaveNote({ ...note, pinned: !note.pinned });
                          }}
                          aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
                          className={`p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer ${
                            note.pinned
                              ? 'text-amber-400'
                              : 'opacity-0 group-hover:opacity-100 text-[var(--text-muted)]'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteNote(note);
                          }}
                          aria-label={`Delete ${note.title}`}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                      {snippet || 'Empty note — click to start writing...'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-glass)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(note.updatedAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span className="text-teal-400 font-semibold opacity-0 group-hover:opacity-100 transition">
                      Open Editor →
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // LEVEL 1: FULL-SCREEN FOLDERS WORKSPACE
  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="glass-card rounded-3xl p-5 md:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3">
          {isConfidential && (
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-lg shrink-0">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
          )}
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">{title}</h1>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isConfidential ? 'Search vault notes...' : 'Search all ideas...'}
              aria-label="Search notes"
              className="pl-9 pr-3 py-2 rounded-xl text-xs bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none focus:border-violet-400 w-48 sm:w-56"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowNewFolderInput((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] hover:opacity-90 border border-[var(--border-glass)] transition cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-violet-400" />
            <span>New Folder</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCreateNote()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-lg hover:brightness-110 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Note</span>
          </button>

          {isConfidential && onLockVault && (
            <button
              type="button"
              onClick={onLockVault}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg hover:brightness-110 transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Vault</span>
            </button>
          )}
        </div>
      </div>

      {/* New Folder Inline Form */}
      {showNewFolderInput && (
        <form
          onSubmit={handleCreateFolder}
          className="glass-card rounded-2xl p-4 flex flex-wrap items-center gap-3 animate-fade-up"
        >
          <FolderPlus className="w-5 h-5 text-violet-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Enter folder name (e.g. Startup Concepts)..."
            className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none focus:border-violet-400"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow cursor-pointer"
          >
            Create Folder
          </button>
          <button
            type="button"
            onClick={() => setShowNewFolderInput(false)}
            className="px-3 py-2 rounded-xl text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-glass)] cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* If user is searching across all ideas, show matching notes directly */}
      {searchQuery.trim() ? (
        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
            Search Results ({folderNotes.length})
          </h2>
          {folderNotes.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-[var(--text-muted)]">
              No matching notes found for &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {folderNotes.map((note) => {
                const parentFolder = folders.find((f) => f.id === note.folderId);
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => {
                      setSelectedFolderId(note.folderId);
                      setSelectedNoteId(note.id);
                      setViewMode('editor');
                    }}
                    className="text-left glass-card rounded-2xl p-5 hover:-translate-y-0.5 hover:border-teal-400/45 transition-all cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold text-violet-400 mb-1">
                      {parentFolder?.name ?? 'Folder'}
                    </div>
                    <h3 className="text-base font-bold truncate">{note.title}</h3>
                    <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-2">
                      {stripHtmlToText(note.contentHtml) || 'Empty note...'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : folders.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center">
          <FolderPlus className="w-10 h-10 mx-auto text-violet-400 mb-3 opacity-80" />
          <h2 className="text-lg font-bold">No folders yet</h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Create your first folder to organize your ideas and notes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {folders.map((folder) => {
            const count = notes.filter((n) => n.folderId === folder.id).length;
            const cardGrad = FOLDER_GRADIENT[folder.color] ?? FOLDER_GRADIENT.purple;
            const iconColor = FOLDER_ICON_COLOR[folder.color] ?? 'text-violet-400';

            return (
              <div
                key={folder.id}
                onClick={() => {
                  if (renamingFolderId === folder.id) return;
                  setSelectedFolderId(folder.id);
                  setViewMode('folder');
                }}
                className={`group glass-card rounded-2xl p-5 bg-gradient-to-br ${cardGrad} hover:-translate-y-1 transition-all duration-200 cursor-pointer flex flex-col justify-between gap-4`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-black/20 border border-white/10 flex items-center justify-center shrink-0">
                    <Folder className={`w-6 h-6 ${iconColor}`} />
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenamingFolderId(folder.id);
                        setRenameValue(folder.name);
                      }}
                      aria-label={`Rename ${folder.name}`}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg bg-black/20 hover:bg-black/35 transition cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteFolder(folder);
                      }}
                      aria-label={`Delete ${folder.name}`}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/35 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  {renamingFolderId === folder.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={renameValue}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => void handleRenameFolder(folder)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleRenameFolder(folder);
                        if (e.key === 'Escape') setRenamingFolderId(null);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/20 text-sm font-bold outline-none"
                    />
                  ) : (
                    <h2 className="text-lg font-extrabold tracking-tight truncate">
                      {folder.name}
                    </h2>
                  )}
                  <div className="mt-1 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span>
                      {count} {count === 1 ? 'note' : 'notes'}
                    </span>
                    <span className="opacity-0 group-hover:opacity-100 font-semibold transition">
                      Open Folder →
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
