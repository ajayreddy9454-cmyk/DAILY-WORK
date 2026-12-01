import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CalendarClock, ClipboardList, Lightbulb, Search, X } from 'lucide-react';
import type { NavSection, RichNote, TimetableEntry, TomorrowTask } from '../types';
import { stripHtmlToText } from '../utils/sanitize';

interface GlobalSearchModalProps {
  open: boolean;
  timetable: TimetableEntry[];
  tasks: TomorrowTask[];
  notes: RichNote[];
  onClose: () => void;
  onSelectResult: (section: NavSection, noteId?: string) => void;
}

export function GlobalSearchModal({
  open,
  timetable,
  tasks,
  notes,
  onClose,
  onSelectResult,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      setQuery('');
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    const handleClose = () => {
      if (d.returnValue) d.returnValue = '';
      onClose();
    };
    d.addEventListener('close', handleClose);
    return () => d.removeEventListener('close', handleClose);
  }, [onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { tt: [], tk: [], nt: [] };

    const tt = timetable.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.notes ?? '').toLowerCase().includes(q)
    );
    const tk = tasks.filter(
      (task) =>
        task.title.toLowerCase().includes(q) ||
        task.description.toLowerCase().includes(q)
    );
    const nt = notes.filter(
      (note) =>
        note.title.toLowerCase().includes(q) ||
        stripHtmlToText(note.contentHtml).toLowerCase().includes(q)
    );

    return { tt: tt.slice(0, 5), tk: tk.slice(0, 5), nt: nt.slice(0, 6) };
  }, [query, timetable, tasks, notes]);

  const hasResults = results.tt.length + results.tk.length + results.nt.length > 0;

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} closedby="any" className="rounded-2xl">
      <div className="glass-card-elevated rounded-2xl p-5 w-full border border-white/15">
        <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-glass)]">
          <Search className="w-5 h-5 text-violet-400 shrink-0" />
          <h1 id={titleId} className="sr-only">
            Global Search
          </h1>
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search My Ideas, Tomorrow's Work, and Timetable..."
            aria-label="Global search query"
            className="flex-1 bg-transparent outline-none text-sm md:text-base"
          />
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close search"
            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 max-h-80 overflow-y-auto space-y-4">
          {!query.trim() ? (
            <p className="text-xs text-[var(--text-muted)] text-center py-8">
              Type to search regular notes, tasks, and timetable blocks. Confidential vault notes are excluded for privacy.
            </p>
          ) : !hasResults ? (
            <p className="text-sm text-[var(--text-muted)] text-center py-8">
              No matches found for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <>
              {results.nt.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                    My Ideas
                  </div>
                  <div className="space-y-1">
                    {results.nt.map((note) => (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => {
                          onSelectResult('ideas', note.id);
                          dialogRef.current?.close();
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-subtle)] text-left transition cursor-pointer"
                      >
                        <Lightbulb className="w-4 h-4 text-teal-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{note.title}</div>
                          <div className="text-xs text-[var(--text-muted)] truncate">
                            {stripHtmlToText(note.contentHtml)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.tk.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                    Tomorrow&apos;s Work
                  </div>
                  <div className="space-y-1">
                    {results.tk.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => {
                          onSelectResult('tomorrow');
                          dialogRef.current?.close();
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-subtle)] text-left transition cursor-pointer"
                      >
                        <ClipboardList className="w-4 h-4 text-pink-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{task.title}</div>
                          <div className="text-xs text-[var(--text-muted)]">
                            {task.priority} • Due {task.dueDate}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.tt.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                    My Timetable
                  </div>
                  <div className="space-y-1">
                    {results.tt.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectResult('timetable');
                          dialogRef.current?.close();
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--bg-subtle)] text-left transition cursor-pointer"
                      >
                        <CalendarClock className="w-4 h-4 text-violet-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{item.title}</div>
                          <div className="text-xs text-[var(--text-muted)] font-mono-num">
                            {item.startTime} – {item.endTime}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
