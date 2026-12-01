import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Check,
  Clock,
  Folder,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Palette,
  Plus,
  Smile,
  Strikethrough,
  Trash2,
  Underline,
} from 'lucide-react';
import type { RichNote } from '../types';
import { sanitizeRichHtml } from '../utils/sanitize';

interface RichTextEditorProps {
  note: RichNote;
  folderName?: string;
  fullScreen?: boolean;
  onBack?: () => void;
  onCreateNewNote?: () => void;
  onSave: (updated: RichNote) => Promise<void> | void;
  onDelete: (note: RichNote) => void;
  isConfidential?: boolean;
}

const TEXT_COLORS = [
  { label: 'Default', value: 'inherit' },
  { label: 'White', value: '#f8fafc' },
  { label: 'Violet', value: '#a78bfa' },
  { label: 'Blue', value: '#60a5fa' },
  { label: 'Teal', value: '#2dd4bf' },
  { label: 'Emerald', value: '#34d399' },
  { label: 'Amber', value: '#fbbf24' },
  { label: 'Pink', value: '#f472b6' },
  { label: 'Rose', value: '#fb7185' },
  { label: 'Slate', value: '#94a3b8' },
];

const HIGHLIGHT_COLORS = [
  { label: 'None', value: 'transparent' },
  { label: 'Violet Glow', value: 'rgba(139, 92, 246, 0.35)' },
  { label: 'Blue Glow', value: 'rgba(59, 130, 246, 0.35)' },
  { label: 'Teal Glow', value: 'rgba(20, 184, 166, 0.35)' },
  { label: 'Pink Glow', value: 'rgba(236, 72, 153, 0.35)' },
  { label: 'Amber Glow', value: 'rgba(245, 158, 11, 0.35)' },
  { label: 'Emerald Glow', value: 'rgba(16, 185, 129, 0.35)' },
  { label: 'Rose Glow', value: 'rgba(244, 63, 94, 0.35)' },
];

const EMOJIS = [
  '💡', '🚀', '✨', '🔥', '🎯', '📌', '🧠', '⚡',
  '📝', '📚', '💻', '🤖', '📈', '💎', '🌟', '✅',
  '🔒', '🛡️', '🔑', '🎨', '🧩', '⏳', '📅', '🏆',
  '🎉', '💬', '🔍', '❤️', '🙏', '👍', '🌊', '🌈',
];

export function RichTextEditor({
  note,
  folderName,
  fullScreen = false,
  onBack,
  onCreateNewNote,
  onSave,
  onDelete,
  isConfidential = false,
}: RichTextEditorProps) {
  const [title, setTitle] = useState(note.title);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [openMenu, setOpenMenu] = useState<'color' | 'highlight' | 'emoji' | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const latestNoteRef = useRef(note);

  useEffect(() => {
    latestNoteRef.current = note;
    setTitle(note.title);
    setSaveState('saved');

    let cancelled = false;
    sanitizeRichHtml(note.contentHtml).then((clean) => {
      if (!cancelled && editorRef.current && editorRef.current.innerHTML !== clean) {
        editorRef.current.innerHTML = clean;
      }
    });

    return () => {
      cancelled = true;
    };
  }, [note.id]);

  const flushSave = async (nextTitle?: string) => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const rawHtml = editorRef.current?.innerHTML ?? latestNoteRef.current.contentHtml;
    const cleanHtml = await sanitizeRichHtml(rawHtml);
    const finalTitle = (nextTitle ?? title).trim() || 'Untitled Note';

    await onSave({
      ...latestNoteRef.current,
      title: finalTitle,
      contentHtml: cleanHtml,
      updatedAt: new Date().toISOString(),
    });
    setSaveState('saved');
  };

  const handleBackClick = async () => {
    await flushSave();
    onBack?.();
  };

  const scheduleSave = (nextTitle?: string) => {
    setSaveState('saving');
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void flushSave(nextTitle);
    }, 400);
  };

  const execCmd = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    scheduleSave();
  };

  const applyFontSize = (size: string) => {
    editorRef.current?.focus();
    document.execCommand('fontSize', false, size);
    scheduleSave();
  };

  const applyTextColor = (color: string) => {
    editorRef.current?.focus();
    if (color === 'inherit') {
      document.execCommand('removeFormat', false);
    } else {
      document.execCommand('foreColor', false, color);
    }
    setOpenMenu(null);
    scheduleSave();
  };

  const applyHighlight = (color: string) => {
    editorRef.current?.focus();
    document.execCommand('hiliteColor', false, color);
    setOpenMenu(null);
    scheduleSave();
  };

  const insertEmoji = (emoji: string) => {
    editorRef.current?.focus();
    document.execCommand('insertText', false, emoji);
    setOpenMenu(null);
    scheduleSave();
  };

  const formattedDate = new Date(note.updatedAt).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className={
        fullScreen
          ? 'fixed inset-0 z-40 bg-[var(--bg-canvas)] flex flex-col overflow-hidden animate-fade-up'
          : 'flex flex-col h-full min-h-[520px]'
      }
    >
      {fullScreen && <div className="app-backdrop" />}

      {/* Top Navigation & Status Bar */}
      <header className="shrink-0 px-4 md:px-8 py-3 border-b border-[var(--border-glass)] bg-[var(--bg-surface)]/80 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={() => void handleBackClick()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] hover:opacity-90 border border-[var(--border-glass)] transition cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          )}

          {folderName && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-violet-500/15 text-violet-300 border border-violet-500/25 shrink-0">
              <Folder className="w-3.5 h-3.5" />
              <span className="truncate max-w-[140px] sm:max-w-[200px]">{folderName}</span>
            </span>
          )}

          <span className="hidden md:inline text-sm font-semibold text-[var(--text-secondary)] truncate max-w-[240px]">
            {title || 'Untitled Note'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mr-1">
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                saveState === 'saved' ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {saveState === 'saved' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{isConfidential ? 'Encrypted & Saved' : 'Saved'}</span>
                </>
              ) : (
                <span>Autosaving...</span>
              )}
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="hidden sm:inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>{formattedDate}</span>
            </span>
          </div>

          {onCreateNewNote && (
            <button
              type="button"
              onClick={async () => {
                await flushSave();
                onCreateNewNote();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow hover:brightness-110 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Note</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onDelete(note)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 border border-rose-500/25 transition cursor-pointer"
            title="Delete note"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Delete</span>
          </button>
        </div>
      </header>

      {/* Main Full-Screen Writing Container */}
      <div className="flex-1 flex flex-col overflow-hidden px-4 sm:px-8 lg:px-16 xl:px-24 pt-4 pb-6 max-w-6xl w-full mx-auto">
        {/* Rich Text Formatting Toolbar */}
        <div className="shrink-0 relative flex flex-wrap items-center gap-1 p-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-glass)] mb-4 shadow-sm">
          <select
            aria-label="Heading level"
            defaultValue="p"
            onChange={(e) => execCmd('formatBlock', e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-surface-elevated)] border border-[var(--border-glass)] outline-none cursor-pointer"
          >
            <option value="p">Paragraph</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="blockquote">Quote</option>
          </select>

          <select
            aria-label="Font size"
            defaultValue="3"
            onChange={(e) => applyFontSize(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-surface-elevated)] border border-[var(--border-glass)] outline-none cursor-pointer"
          >
            <option value="2">Small</option>
            <option value="3">Normal</option>
            <option value="4">Large</option>
            <option value="5">Huge</option>
          </select>

          <div className="w-px h-5 bg-[var(--border-glass)] mx-1" />

          <ToolbarButton icon={<Bold className="w-4 h-4" />} label="Bold" onClick={() => execCmd('bold')} />
          <ToolbarButton icon={<Italic className="w-4 h-4" />} label="Italic" onClick={() => execCmd('italic')} />
          <ToolbarButton icon={<Underline className="w-4 h-4" />} label="Underline" onClick={() => execCmd('underline')} />
          <ToolbarButton
            icon={<Strikethrough className="w-4 h-4" />}
            label="Strikethrough"
            onClick={() => execCmd('strikeThrough')}
          />

          <div className="w-px h-5 bg-[var(--border-glass)] mx-1" />

          <ToolbarButton
            icon={<List className="w-4 h-4" />}
            label="Bullet list"
            onClick={() => execCmd('insertUnorderedList')}
          />
          <ToolbarButton
            icon={<ListOrdered className="w-4 h-4" />}
            label="Numbered list"
            onClick={() => execCmd('insertOrderedList')}
          />

          <div className="w-px h-5 bg-[var(--border-glass)] mx-1" />

          <ToolbarButton
            icon={<AlignLeft className="w-4 h-4" />}
            label="Align left"
            onClick={() => execCmd('justifyLeft')}
          />
          <ToolbarButton
            icon={<AlignCenter className="w-4 h-4" />}
            label="Align center"
            onClick={() => execCmd('justifyCenter')}
          />
          <ToolbarButton
            icon={<AlignRight className="w-4 h-4" />}
            label="Align right"
            onClick={() => execCmd('justifyRight')}
          />

          <div className="w-px h-5 bg-[var(--border-glass)] mx-1" />

          {/* Text Color Picker */}
          <div className="relative">
            <ToolbarButton
              icon={<Palette className="w-4 h-4 text-violet-400" />}
              label="Text color"
              onClick={() => setOpenMenu((m) => (m === 'color' ? null : 'color'))}
            />
            {openMenu === 'color' && (
              <div className="absolute left-0 top-10 z-30 glass-card-elevated rounded-xl p-2.5 w-48 grid grid-cols-5 gap-1.5 border border-white/15">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    title={c.label}
                    aria-label={`Text color ${c.label}`}
                    onClick={() => applyTextColor(c.value)}
                    className="w-7 h-7 rounded-lg border border-white/20 hover:scale-110 transition cursor-pointer flex items-center justify-center text-xs"
                    style={{ backgroundColor: c.value === 'inherit' ? 'transparent' : c.value }}
                  >
                    {c.value === 'inherit' ? 'A' : ''}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Highlight Color Picker */}
          <div className="relative">
            <ToolbarButton
              icon={<Highlighter className="w-4 h-4 text-amber-400" />}
              label="Highlight color"
              onClick={() => setOpenMenu((m) => (m === 'highlight' ? null : 'highlight'))}
            />
            {openMenu === 'highlight' && (
              <div className="absolute left-0 top-10 z-30 glass-card-elevated rounded-xl p-2.5 w-44 grid grid-cols-4 gap-1.5 border border-white/15">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    title={c.label}
                    aria-label={`Highlight ${c.label}`}
                    onClick={() => applyHighlight(c.value)}
                    className="w-8 h-7 rounded-lg border border-white/20 hover:scale-110 transition cursor-pointer flex items-center justify-center text-[10px]"
                    style={{ backgroundColor: c.value }}
                  >
                    {c.value === 'transparent' ? 'Off' : ''}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Emoji Picker */}
          <div className="relative">
            <ToolbarButton
              icon={<Smile className="w-4 h-4 text-pink-400" />}
              label="Insert emoji"
              onClick={() => setOpenMenu((m) => (m === 'emoji' ? null : 'emoji'))}
            />
            {openMenu === 'emoji' && (
              <div className="absolute right-0 sm:left-0 top-10 z-30 glass-card-elevated rounded-xl p-2.5 w-60 grid grid-cols-8 gap-1 border border-white/15">
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => insertEmoji(emoji)}
                    className="w-6 h-6 rounded hover:bg-white/10 transition cursor-pointer text-base flex items-center justify-center"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Large Editable Title */}
        <input
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            scheduleSave(e.target.value);
          }}
          onBlur={() => void flushSave()}
          placeholder="Untitled Idea..."
          aria-label="Note title"
          className="shrink-0 w-full bg-transparent text-3xl sm:text-4xl font-extrabold tracking-tight outline-none placeholder:text-[var(--text-muted)] pb-3 mb-3 border-b border-[var(--border-glass)]/60"
        />

        {/* Spacious Full-Height Writing Canvas */}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={() => scheduleSave()}
          onBlur={() => void flushSave()}
          data-placeholder="Write freely without limits — capture your ideas, plans, and thoughts..."
          className="rich-editor-content flex-1 overflow-y-auto rounded-2xl p-5 sm:p-8 bg-[var(--bg-surface)]/65 border border-[var(--border-glass)] focus:border-violet-500/50 transition text-base sm:text-lg leading-relaxed"
        />
      </div>
    </div>
  );
}

function ToolbarButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="p-2 rounded-lg hover:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer"
    >
      {icon}
    </button>
  );
}
