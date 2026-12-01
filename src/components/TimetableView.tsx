import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Coffee,
  Edit3,
  GripVertical,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { TimetableCategory, TimetableEntry } from '../types';

interface TimetableViewProps {
  entries: TimetableEntry[];
  onSaveEntry: (entry: TimetableEntry) => Promise<void>;
  onDeleteEntry: (entry: TimetableEntry) => void;
  onReorder: (nextEntries: TimetableEntry[]) => Promise<void>;
  onResetDefaults: () => void;
}

const COLOR_STYLES: Record<string, string> = {
  purple: 'from-violet-500/25 to-purple-500/10 border-violet-500/35',
  blue: 'from-blue-500/25 to-cyan-500/10 border-blue-500/35',
  pink: 'from-pink-500/25 to-rose-500/10 border-pink-500/35',
  teal: 'from-teal-500/25 to-emerald-500/10 border-teal-500/35',
  amber: 'from-amber-500/25 to-orange-500/10 border-amber-500/35',
  emerald: 'from-emerald-500/25 to-green-500/10 border-emerald-500/35',
};

const DOT_STYLES: Record<string, string> = {
  purple: 'bg-violet-400',
  blue: 'bg-blue-400',
  pink: 'bg-pink-400',
  teal: 'bg-teal-400',
  amber: 'bg-amber-400',
  emerald: 'bg-emerald-400',
};

export function TimetableView({
  entries,
  onSaveEntry,
  onDeleteEntry,
  onReorder,
  onResetDefaults,
}: TimetableViewProps) {
  const [editing, setEditing] = useState<TimetableEntry | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);

  const completed = entries.filter((e) => e.completed).length;
  const pct = entries.length > 0 ? Math.round((completed / entries.length) * 100) : 0;

  const openNewModal = () => {
    setEditing({
      id: `tt-${crypto.randomUUID()}`,
      title: '',
      startTime: '7:00 AM',
      endTime: '8:00 AM',
      category: 'study',
      color: 'purple',
      notes: '',
      completed: false,
      order: entries.length,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (entry: TimetableEntry) => {
    setEditing({ ...entry });
    setIsModalOpen(true);
  };

  const toggleCompleted = async (entry: TimetableEntry) => {
    await onSaveEntry({ ...entry, completed: !entry.completed });
  };

  const moveEntry = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= entries.length) return;
    const copy = [...entries];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    const reindexed = copy.map((item, idx) => ({ ...item, order: idx }));
    await onReorder(reindexed);
  };

  const handleDrop = async (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const fromIdx = entries.findIndex((e) => e.id === dragId);
    const toIdx = entries.findIndex((e) => e.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const copy = [...entries];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    const reindexed = copy.map((item, idx) => ({ ...item, order: idx }));
    setDragId(null);
    await onReorder(reindexed);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header & Progress */}
      <div className="glass-card rounded-3xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">My Timetable</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Your editable daily focus &amp; fresh-up schedule. Drag cards or use arrows to rearrange.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] text-xs font-semibold">
            Progress: <span className="text-teal-400">{completed}/{entries.length}</span> ({pct}%)
          </div>
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] hover:opacity-90 border border-[var(--border-glass)] transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-lg hover:brightness-110 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Block</span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 via-pink-500 to-teal-400 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Timeline Cards */}
      {entries.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <Clock className="w-10 h-10 mx-auto text-violet-400 mb-3 opacity-80" />
          <h3 className="text-lg font-bold">No timetable blocks yet</h3>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Add your first study or break block, or restore your default schedule.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((entry, idx) => {
            const cardStyle = COLOR_STYLES[entry.color] ?? COLOR_STYLES.purple;
            const dotStyle = DOT_STYLES[entry.color] ?? DOT_STYLES.purple;

            return (
              <div
                key={entry.id}
                draggable
                onDragStart={() => setDragId(entry.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void handleDrop(entry.id)}
                className={`glass-card rounded-2xl p-4 md:p-5 bg-gradient-to-r ${cardStyle} transition-all duration-200 hover:-translate-y-0.5 ${
                  entry.completed ? 'opacity-75' : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="mt-1 cursor-grab text-[var(--text-muted)] hidden sm:block" title="Drag to reorder">
                      <GripVertical className="w-4 h-4" />
                    </div>

                    <button
                      type="button"
                      onClick={() => void toggleCompleted(entry)}
                      aria-label={entry.completed ? `Mark ${entry.title} incomplete` : `Mark ${entry.title} complete`}
                      className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition cursor-pointer ${
                        entry.completed
                          ? 'bg-emerald-500 border-emerald-400 text-white'
                          : 'border-white/30 hover:border-violet-400 bg-black/10'
                      }`}
                    >
                      {entry.completed && <Check className="w-4 h-4" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${dotStyle}`} />
                        <h3
                          className={`text-base md:text-lg font-bold tracking-tight ${
                            entry.completed ? 'line-through opacity-70' : ''
                          }`}
                        >
                          {entry.title}
                        </h3>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-black/20 border border-white/10 capitalize">
                          {entry.category === 'break' && <Coffee className="w-3 h-3 text-teal-300" />}
                          {entry.category === 'break' ? 'Fresh-up / Break' : entry.category}
                        </span>
                      </div>

                      <div className="mt-1 flex items-center gap-2 text-xs md:text-sm font-mono-num text-[var(--text-secondary)]">
                        <Clock className="w-3.5 h-3.5 text-violet-300" />
                        <span>
                          {entry.startTime} – {entry.endTime}
                        </span>
                      </div>

                      {entry.notes && (
                        <p className="mt-1.5 text-xs md:text-sm text-[var(--text-secondary)]">
                          {entry.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => void moveEntry(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move up"
                      className="p-2 rounded-xl bg-black/15 hover:bg-black/30 disabled:opacity-30 transition cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void moveEntry(idx, 1)}
                      disabled={idx === entries.length - 1}
                      aria-label="Move down"
                      className="p-2 rounded-xl bg-black/15 hover:bg-black/30 disabled:opacity-30 transition cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(entry)}
                      aria-label={`Edit ${entry.title}`}
                      className="p-2 rounded-xl bg-black/15 hover:bg-black/30 transition cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry)}
                      aria-label={`Delete ${entry.title}`}
                      className="p-2 rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/30 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && editing && (
        <TimetableModal
          entry={editing}
          onClose={() => setIsModalOpen(false)}
          onSave={async (saved) => {
            await onSaveEntry(saved);
            setIsModalOpen(false);
          }}
        />
      )}
    </div>
  );
}

function TimetableModal({
  entry,
  onClose,
  onSave,
}: {
  entry: TimetableEntry;
  onClose: () => void;
  onSave: (entry: TimetableEntry) => Promise<void>;
}) {
  const [form, setForm] = useState(entry);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
    const handleClose = () => {
      d?.returnValue && (d.returnValue = '');
      onClose();
    };
    d?.addEventListener('close', handleClose);
    return () => d?.removeEventListener('close', handleClose);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    await onSave({ ...form, title: form.title.trim() });
  };

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} closedby="any" className="rounded-2xl">
      <form
        onSubmit={handleSubmit}
        className="glass-card-elevated rounded-2xl p-6 w-full border border-white/15 space-y-4"
      >
        <h1 id={titleId} className="text-xl font-bold">
          {entry.title ? 'Edit Schedule Block' : 'Add Schedule Block'}
        </h1>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Activity Title
          </label>
          <input
            type="text"
            required
            autoFocus
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., DSA Practice"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none focus:border-violet-400 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Start Time
            </label>
            <input
              type="text"
              required
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              placeholder="9:30 AM"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              End Time
            </label>
            <input
              type="text"
              required
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              placeholder="12:20 PM"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as TimetableCategory })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            >
              <option value="study">Study</option>
              <option value="project">Project</option>
              <option value="practice">Practice</option>
              <option value="break">Fresh-up / Break</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Card Color
            </label>
            <select
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            >
              <option value="purple">Purple</option>
              <option value="blue">Blue</option>
              <option value="pink">Pink</option>
              <option value="teal">Teal</option>
              <option value="emerald">Emerald</option>
              <option value="amber">Amber</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Notes (Optional)
          </label>
          <textarea
            rows={2}
            value={form.notes ?? ''}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Focus goals or topics..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm resize-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="px-4 py-2 rounded-xl text-sm font-medium bg-[var(--bg-subtle)] border border-[var(--border-glass)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-lg cursor-pointer"
          >
            Save Block
          </button>
        </div>
      </form>
    </dialog>
  );
}
