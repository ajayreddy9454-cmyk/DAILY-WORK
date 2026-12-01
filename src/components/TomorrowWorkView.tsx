import { useEffect, useId, useRef, useState } from 'react';
import {
  Archive,
  Bell,
  Calendar,
  CalendarArrowUp,
  Check,
  ClipboardList,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { getTodayDateStr, getTomorrowDateStr } from '../db/seed';
import type { TaskPriority, TomorrowTask } from '../types';

interface TomorrowWorkViewProps {
  tasks: TomorrowTask[];
  onSaveTask: (task: TomorrowTask) => Promise<void>;
  onDeleteTask: (task: TomorrowTask) => void;
  onArchiveAllCompleted: () => Promise<void>;
}

export function TomorrowWorkView({
  tasks,
  onSaveTask,
  onDeleteTask,
  onArchiveAllCompleted,
}: TomorrowWorkViewProps) {
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [priorityFilter, setPriorityFilter] = useState<'All' | TaskPriority>('All');
  const [editing, setEditing] = useState<TomorrowTask | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const activeTasks = tasks.filter((t) => !t.archived);
  const archivedTasks = tasks.filter((t) => t.archived);

  const filterFn = (t: TomorrowTask) =>
    priorityFilter === 'All' ? true : t.priority === priorityFilter;

  const pending = activeTasks.filter((t) => !t.completed && filterFn(t));
  const completed = activeTasks.filter((t) => t.completed && filterFn(t));

  const openNewModal = () => {
    const now = new Date().toISOString();
    setEditing({
      id: `task-${crypto.randomUUID()}`,
      title: '',
      description: '',
      priority: 'Medium',
      dueDate: getTomorrowDateStr(),
      reminderTime: '',
      completed: false,
      archived: false,
      createdAt: now,
      updatedAt: now,
    });
    setIsModalOpen(true);
  };

  const toggleComplete = async (task: TomorrowTask) => {
    await onSaveTask({
      ...task,
      completed: !task.completed,
      updatedAt: new Date().toISOString(),
    });
  };

  const moveDate = async (task: TomorrowTask, nextDate: string) => {
    await onSaveTask({
      ...task,
      dueDate: nextDate,
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleArchive = async (task: TomorrowTask) => {
    await onSaveTask({
      ...task,
      archived: !task.archived,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="glass-card rounded-3xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Tomorrow&apos;s Work
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Plan tomorrow&apos;s deliverables, set priorities &amp; visual reminders, or reschedule dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl p-1 bg-[var(--bg-subtle)] border border-[var(--border-glass)]">
            <button
              type="button"
              onClick={() => setTab('active')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                tab === 'active'
                  ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Active ({activeTasks.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('archived')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                tab === 'archived'
                  ? 'bg-gradient-to-r from-violet-500 to-blue-500 text-white shadow'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Archived ({archivedTasks.length})
            </button>
          </div>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'All' | TaskPriority)}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none cursor-pointer"
          >
            <option value="All">All Priorities</option>
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-pink-600 to-rose-500 text-white shadow-lg hover:brightness-110 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {tab === 'active' ? (
        <div className="space-y-6">
          {/* Pending Section */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
              Pending ({pending.length})
            </h2>
            {pending.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center">
                <ClipboardList className="w-10 h-10 mx-auto text-pink-400 mb-3 opacity-80" />
                <h3 className="text-base font-bold">No pending tasks</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Click &ldquo;Add Task&rdquo; to schedule work for tomorrow or another date.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {pending.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggleComplete={() => void toggleComplete(task)}
                    onEdit={() => {
                      setEditing({ ...task });
                      setIsModalOpen(true);
                    }}
                    onDelete={() => onDeleteTask(task)}
                    onMoveDate={(d) => void moveDate(task, d)}
                    onToggleArchive={() => void toggleArchive(task)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Completed Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Completed ({completed.length})
              </h2>
              {completed.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onArchiveAllCompleted()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-400 hover:text-teal-300 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Archive All Completed</span>
                </button>
              )}
            </div>

            {completed.length > 0 && (
              <div className="grid grid-cols-1 gap-3">
                {completed.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggleComplete={() => void toggleComplete(task)}
                    onEdit={() => {
                      setEditing({ ...task });
                      setIsModalOpen(true);
                    }}
                    onDelete={() => onDeleteTask(task)}
                    onMoveDate={(d) => void moveDate(task, d)}
                    onToggleArchive={() => void toggleArchive(task)}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="space-y-3">
          {archivedTasks.length === 0 ? (
            <div className="glass-card rounded-2xl p-10 text-center">
              <Archive className="w-10 h-10 mx-auto text-violet-400 mb-3 opacity-80" />
              <h3 className="text-base font-bold">Archive is empty</h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Completed tasks you archive will appear here for reference.
              </p>
            </div>
          ) : (
            archivedTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onToggleComplete={() => void toggleComplete(task)}
                onEdit={() => {
                  setEditing({ ...task });
                  setIsModalOpen(true);
                }}
                onDelete={() => onDeleteTask(task)}
                onMoveDate={(d) => void moveDate(task, d)}
                onToggleArchive={() => void toggleArchive(task)}
              />
            ))
          )}
        </section>
      )}

      {isModalOpen && editing && (
        <TaskModal
          task={editing}
          onClose={() => setIsModalOpen(false)}
          onSave={async (saved) => {
            await onSaveTask(saved);
            setIsModalOpen(false);
          }}
        />
      )}
    </div>
  );
}

function TaskCard({
  task,
  onToggleComplete,
  onEdit,
  onDelete,
  onMoveDate,
  onToggleArchive,
}: {
  task: TomorrowTask;
  onToggleComplete: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onMoveDate: (date: string) => void;
  onToggleArchive: () => void;
}) {
  const priorityStyle =
    task.priority === 'High'
      ? 'bg-rose-500/20 text-rose-300 border-rose-500/35'
      : task.priority === 'Medium'
      ? 'bg-amber-500/20 text-amber-300 border-amber-500/35'
      : 'bg-teal-500/20 text-teal-300 border-teal-500/35';

  const addDays = (days: number) => {
    const d = new Date(task.dueDate || getTomorrowDateStr());
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  return (
    <div
      className={`glass-card rounded-2xl p-4 md:p-5 transition-all hover:border-pink-400/35 ${
        task.completed ? 'opacity-70' : ''
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onToggleComplete}
            aria-label={task.completed ? `Mark ${task.title} pending` : `Mark ${task.title} completed`}
            className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition cursor-pointer ${
              task.completed
                ? 'bg-emerald-500 border-emerald-400 text-white'
                : 'border-white/30 hover:border-pink-400 bg-black/10'
            }`}
          >
            {task.completed && <Check className="w-4 h-4" />}
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className={`text-base font-bold ${task.completed ? 'line-through' : ''}`}>
                {task.title}
              </h3>
              <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${priorityStyle}`}>
                {task.priority}
              </span>
              {task.reminderTime && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/35 animate-pulse">
                  <Bell className="w-3 h-3" />
                  <span>{task.reminderTime}</span>
                </span>
              )}
            </div>

            {task.description && (
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{task.description}</p>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1 font-mono-num">
                <Calendar className="w-3.5 h-3.5" />
                Due: {task.dueDate}
              </span>
              <button
                type="button"
                onClick={() => onMoveDate(getTodayDateStr())}
                className="inline-flex items-center gap-1 hover:text-violet-300 transition cursor-pointer"
                title="Move to Today"
              >
                <CalendarArrowUp className="w-3.5 h-3.5" />
                <span>Move Today</span>
              </button>
              <button
                type="button"
                onClick={() => onMoveDate(addDays(1))}
                className="inline-flex items-center gap-1 hover:text-pink-300 transition cursor-pointer"
                title="Push +1 day"
              >
                <span>+1 Day</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-start shrink-0">
          <button
            type="button"
            onClick={onToggleArchive}
            title={task.archived ? 'Restore from archive' : 'Archive task'}
            aria-label={task.archived ? 'Restore task' : 'Archive task'}
            className="p-2 rounded-xl bg-[var(--bg-subtle)] hover:opacity-90 border border-[var(--border-glass)] transition cursor-pointer"
          >
            {task.archived ? <RotateCcw className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${task.title}`}
            className="p-2 rounded-xl bg-[var(--bg-subtle)] hover:opacity-90 border border-[var(--border-glass)] transition cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${task.title}`}
            className="p-2 rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/30 border border-rose-500/25 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function TaskModal({
  task,
  onClose,
  onSave,
}: {
  task: TomorrowTask;
  onClose: () => void;
  onSave: (task: TomorrowTask) => Promise<void>;
}) {
  const [form, setForm] = useState(task);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
    const handleClose = () => {
      if (d?.returnValue) d.returnValue = '';
      onClose();
    };
    d?.addEventListener('close', handleClose);
    return () => d?.removeEventListener('close', handleClose);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    await onSave({
      ...form,
      title: form.title.trim(),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} closedby="any" className="rounded-2xl">
      <form
        onSubmit={handleSubmit}
        className="glass-card-elevated rounded-2xl p-6 w-full border border-white/15 space-y-4"
      >
        <h1 id={titleId} className="text-xl font-bold">
          {task.title ? 'Edit Task' : "Add Tomorrow's Task"}
        </h1>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Task Title
          </label>
          <input
            type="text"
            required
            autoFocus
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., Complete CNN assignment"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Description
          </label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Add details, links, or checklist notes..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Priority
            </label>
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}
              className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Due Date
            </label>
            <input
              type="date"
              required
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Reminder
            </label>
            <input
              type="time"
              value={form.reminderTime ?? ''}
              onChange={(e) => setForm({ ...form, reminderTime: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-glass)] outline-none text-sm"
            />
          </div>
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
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-pink-600 to-rose-500 text-white shadow-lg cursor-pointer"
          >
            Save Task
          </button>
        </div>
      </form>
    </dialog>
  );
}
