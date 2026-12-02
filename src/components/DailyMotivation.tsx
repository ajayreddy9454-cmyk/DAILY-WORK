import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import {
  formatQuoteCounter,
  getKolkataSlotInfo,
  getScheduledQuoteIndex,
  PERSONAL_QUOTES,
} from '../utils/motivation';

export function DailyMotivation() {
  const [, setSlotKey] = useState(() => getKolkataSlotInfo().totalSlot);
  const [scheduledIndex, setScheduledIndex] = useState(() => getScheduledQuoteIndex());
  const [previewOffset, setPreviewOffset] = useState(0);

  // Check every 30s for midnight / noon IST transition without extra DB writes
  useEffect(() => {
    const syncSlot = () => {
      const now = new Date();
      const nextSlot = getKolkataSlotInfo(now).totalSlot;
      const nextIndex = getScheduledQuoteIndex(now);
      setSlotKey((prev) => (prev === nextSlot ? prev : nextSlot));
      setScheduledIndex((prev) => (prev === nextIndex ? prev : nextIndex));
    };

    const timer = window.setInterval(syncSlot, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const total = PERSONAL_QUOTES.length;
  const displayIndex = (((scheduledIndex + previewOffset) % total) + total) % total;
  const activeQuote = PERSONAL_QUOTES[displayIndex];
  const isPreviewing = previewOffset !== 0;

  return (
    <section
      aria-label="Daily Motivation"
      className="glass-card rounded-3xl p-5 md:p-6 relative overflow-hidden border border-violet-400/25 shadow-[0_0_40px_-12px_rgba(139,92,246,0.35)]"
    >
      {/* Subtle ambient glow */}
      <div className="absolute -left-12 -top-12 w-44 h-44 rounded-full bg-violet-500/20 blur-3xl pointer-events-none" />
      <div className="absolute -right-10 -bottom-12 w-44 h-44 rounded-full bg-teal-400/15 blur-3xl pointer-events-none" />

      <div className="relative flex flex-col gap-3">
        {/* Top Row: Heading, Subtitle, Counter & Preview Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--text-muted)]">
            Keep going. Your story isn&apos;t over.
          </p>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono-num font-semibold px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-glass)] text-[var(--text-secondary)]">
              {formatQuoteCounter(displayIndex, total)}
            </span>

            {isPreviewing && (
              <button
                type="button"
                onClick={() => setPreviewOffset(0)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-violet-500/20 text-violet-300 hover:bg-violet-500/30 border border-violet-500/35 transition cursor-pointer"
                title="Return to scheduled quote"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Back to Today</span>
              </button>
            )}

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPreviewOffset((o) => o - 1)}
                aria-label="Previous quote preview"
                title="Previous quote"
                className="p-1.5 rounded-xl bg-[var(--bg-subtle)] hover:opacity-90 border border-[var(--border-glass)] transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewOffset((o) => o + 1)}
                aria-label="Next quote preview"
                title="Next quote"
                className="p-1.5 rounded-xl bg-[var(--bg-subtle)] hover:opacity-90 border border-[var(--border-glass)] transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Prominent Quote Display with Smooth Transition */}
        <div key={displayIndex} className="pt-1 animate-fade-up">
          <blockquote className="text-lg sm:text-xl md:text-2xl font-display font-bold tracking-tight leading-snug text-[var(--text-primary)]">
            {activeQuote}
          </blockquote>
        </div>

        {isPreviewing && (
          <div className="text-[11px] text-[var(--text-muted)] pt-0.5">
            Preview mode (automatic schedule unchanged)
          </div>
        )}
      </div>
    </section>
  );
}
