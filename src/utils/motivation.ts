export const PERSONAL_QUOTES: readonly string[] = [
  'KEEP TRYING.',
  "Never blame yourself. You did everything you could, and you're still trying.",
  "If you fail, it's okay. The important thing is that you tried!",
  'Sleeping early makes you more active.',
  "Keep smiling, even when you're losing the game.",
  'The real game begins now.',
  "Don't express or share all your emotions, whether sad, happy, or depressed. Choose carefully whom you trust.",
  "If I don't experience failures, how will I learn to handle future challenges?",
  'If you fail, you still have Plan B, Plan C, Plan D...',
  'Walking and exercise are important.',
  'Listening to music can make you active and happy.',
  'Never blame anything. Take responsibility and keep moving.',
  'Nothing is permanent. One day, we will all die.',
  'What you need in 2026 may not matter in 2126.',
  "You know something? We won't be alive in 2126. So why are you overthinking? KEEP TRYING.",
  'What about your novel? Are you writing it?',
  "If you're thinking too much about your failure, remember how much you cared about it. Now get up and do whatever you can.",
  'Never compare yourself to others.',
];

// Anchor: 2026-12-02 12:00 PM Asia/Kolkata (slot 1 of that day) -> Quote 01 / 18
const ANCHOR_DAYS_SINCE_EPOCH = Math.floor(Date.UTC(2026, 11, 2) / 86_400_000);
const ANCHOR_TOTAL_SLOT = ANCHOR_DAYS_SINCE_EPOCH * 2 + 1;

export interface KolkataSlotInfo {
  dateStr: string;
  hour: number;
  slotInDay: 0 | 1; // 0: 12:00 AM - 11:59 AM, 1: 12:00 PM - 11:59 PM
  totalSlot: number;
  slotLabel: string;
}

const kolkataFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hour12: false,
});

export function getKolkataSlotInfo(date: Date = new Date()): KolkataSlotInfo {
  const parts = kolkataFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '0';

  const year = Number(get('year'));
  const month = Number(get('month'));
  const day = Number(get('day'));
  const rawHour = Number(get('hour'));
  const hour = rawHour % 24;

  const daysSinceEpoch = Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
  const slotInDay: 0 | 1 = hour < 12 ? 0 : 1;
  const totalSlot = daysSinceEpoch * 2 + slotInDay;

  const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const slotLabel = slotInDay === 0 ? '12:00 AM – 11:59 AM IST' : '12:00 PM – 11:59 PM IST';

  return { dateStr, hour, slotInDay, totalSlot, slotLabel };
}

/**
 * Deterministically computes the sequential 0-based quote index for the given timestamp
 * in Asia/Kolkata timezone. Advances by +1 every 12-hour slot and wraps after the last quote.
 */
export function getScheduledQuoteIndex(date: Date = new Date()): number {
  const { totalSlot } = getKolkataSlotInfo(date);
  const count = PERSONAL_QUOTES.length;
  const delta = totalSlot - ANCHOR_TOTAL_SLOT;
  return ((delta % count) + count) % count;
}

export function formatQuoteCounter(index: number, total: number = PERSONAL_QUOTES.length): string {
  const num = String(index + 1).padStart(2, '0');
  const tot = String(total).padStart(2, '0');
  return `Quote ${num} / ${tot}`;
}
