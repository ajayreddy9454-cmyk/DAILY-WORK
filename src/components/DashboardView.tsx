import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Lightbulb,
  Lock,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import type { NavSection, NoteFolder, RichNote, TimetableEntry, TomorrowTask } from '../types';
import { DailyMotivation } from './DailyMotivation';

interface DashboardViewProps {
  userName: string;
  timetable: TimetableEntry[];
  tasks: TomorrowTask[];
  folders: NoteFolder[];
  notes: RichNote[];
  vaultUnlocked: boolean;
  onNavigate: (section: NavSection) => void;
  onOpenSearch: () => void;
}

export function DashboardView({
  userName,
  timetable,
  tasks,
  folders,
  notes,
  vaultUnlocked,
  onNavigate,
  onOpenSearch,
}: DashboardViewProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const completedBlocks = timetable.filter((t) => t.completed).length;
  const totalBlocks = timetable.length;
  const progressPct = totalBlocks > 0 ? Math.round((completedBlocks / totalBlocks) * 100) : 0;

  const pendingTasks = tasks.filter((t) => !t.completed && !t.archived);
  const highPriorityCount = pendingTasks.filter((t) => t.priority === 'High').length;

  const dateFormatted = now.toLocaleDateString([], {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const timeFormatted = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Daily Motivation */}
      <DailyMotivation />

      {/* Hero Banner */}
      <section className="glass-card rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-gradient-to-br from-violet-500/25 via-pink-500/20 to-teal-500/20 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-violet-500/15 text-violet-300 border border-violet-500/25 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>DAILY WORK OS • {userName}&apos;s Workspace</span>
            </div>
            <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-violet-400 via-pink-400 to-teal-300 bg-clip-text text-transparent">
              Make Today Count
            </h1>
            <p className="mt-2 text-sm md:text-base text-[var(--text-secondary)]">
              {dateFormatted}
            </p>
          </div>

          {/* Live Clock & Daily Progress */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-4">
            <div className="glass-card-elevated rounded-2xl px-5 py-4 min-w-[180px]">
              <div className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                Live Clock
              </div>
              <div className="font-mono-num text-2xl md:text-3xl font-bold mt-1 tracking-tight">
                {timeFormatted}
              </div>
            </div>

            <div className="glass-card-elevated rounded-2xl px-5 py-4 min-w-[190px]">
              <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                <span>Daily Progress</span>
                <span className="text-teal-400 font-bold">{progressPct}%</span>
              </div>
              <div className="mt-2.5 h-2.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 via-pink-500 to-teal-400 transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="mt-1.5 text-xs text-[var(--text-secondary)]">
                {completedBlocks} of {totalBlocks} schedule blocks done
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-6 pt-5 border-t border-[var(--border-glass)] flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mr-1">
            Quick Actions:
          </span>
          <button
            type="button"
            onClick={() => onNavigate('timetable')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-md hover:brightness-110 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Timetable</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tomorrow')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-pink-600 to-rose-500 text-white shadow-md hover:brightness-110 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Plan Tomorrow</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ideas')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-md hover:brightness-110 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Idea</span>
          </button>
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-subtle)] hover:opacity-90 border border-[var(--border-glass)] transition cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Search (Ctrl+K)</span>
          </button>
        </div>
      </section>

      {/* Four Main Section Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <DashboardSectionCard
          title="1. My Timetable"
          subtitle={`${completedBlocks}/${totalBlocks} blocks completed`}
          accent="from-violet-500 to-blue-500"
          icon={<CalendarClock className="w-6 h-6 text-white" />}
          badge={`${progressPct}% Done`}
          onClick={() => onNavigate('timetable')}
        />
        <DashboardSectionCard
          title="2. Tomorrow's Work"
          subtitle={`${pendingTasks.length} pending • ${highPriorityCount} high priority`}
          accent="from-pink-500 to-rose-500"
          icon={<ClipboardList className="w-6 h-6 text-white" />}
          badge={`${pendingTasks.length} Active`}
          onClick={() => onNavigate('tomorrow')}
        />
        <DashboardSectionCard
          title="3. My Ideas"
          subtitle={`${folders.length} folders • ${notes.length} notes`}
          accent="from-teal-400 to-emerald-500"
          icon={<Lightbulb className="w-6 h-6 text-white" />}
          badge="Rich Notebook"
          onClick={() => onNavigate('ideas')}
        />
        <DashboardSectionCard
          title="4. Confidential"
          subtitle={vaultUnlocked ? 'Vault unlocked in memory' : 'AES-GCM Encrypted Vault'}
          accent="from-amber-500 to-orange-500"
          icon={<Lock className="w-6 h-6 text-white" />}
          badge={vaultUnlocked ? 'Unlocked' : 'PIN Locked'}
          onClick={() => onNavigate('confidential')}
        />
      </section>

      {/* Today's Focus & Tomorrow's High Priority Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold">Today&apos;s Schedule Snapshot</h2>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="text-xs font-semibold text-violet-400 hover:text-violet-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Open Timetable</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2.5">
            {timetable.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-glass)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      item.completed ? 'text-emerald-400' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold truncate ${
                        item.completed ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] font-mono-num">
                      {item.startTime} – {item.endTime}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/5 border border-[var(--border-glass)] capitalize shrink-0">
                  {item.category}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold">Tomorrow&apos;s Priority Queue</h2>
            <button
              type="button"
              onClick={() => onNavigate('tomorrow')}
              className="text-xs font-semibold text-pink-400 hover:text-pink-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Plan Tasks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {pendingTasks.length === 0 ? (
            <div className="text-center py-10 text-sm text-[var(--text-muted)]">
              No pending tasks yet. Add your next goal in Tomorrow&apos;s Work!
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingTasks.slice(0, 5).map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-glass)]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{task.title}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Due {task.dueDate}
                      {task.reminderTime ? ` • Reminder ${task.reminderTime}` : ''}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                      task.priority === 'High'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : task.priority === 'Medium'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                    }`}
                  >
                    {task.priority}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function DashboardSectionCard({
  title,
  subtitle,
  accent,
  icon,
  badge,
  onClick,
}: {
  title: string;
  subtitle: string;
  accent: string;
  icon: React.ReactNode;
  badge: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left glass-card rounded-2xl p-5 hover:-translate-y-1 hover:border-violet-400/40 transition-all duration-200 cursor-pointer"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${accent} flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform`}
        >
          {icon}
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-glass)]">
          {badge}
        </span>
      </div>
      <h3 className="mt-4 text-base font-bold tracking-tight">{title}</h3>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">{subtitle}</p>
    </button>
  );
}
