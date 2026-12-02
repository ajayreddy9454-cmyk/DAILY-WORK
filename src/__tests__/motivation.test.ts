import { describe, expect, it } from 'vitest';
import {
  formatQuoteCounter,
  getKolkataSlotInfo,
  getScheduledQuoteIndex,
  PERSONAL_QUOTES,
} from '../utils/motivation';

describe('DAILY MOTIVATION — Asia/Kolkata 12-hour sequential rotation', () => {
  it('contains all 18 personal quotes in exact order', () => {
    expect(PERSONAL_QUOTES).toHaveLength(18);
    expect(PERSONAL_QUOTES[0]).toBe('KEEP TRYING.');
    expect(PERSONAL_QUOTES[17]).toBe('Never compare yourself to others.');
  });

  it('transitions sequentially at midnight and noon IST without skipping or duplicating', () => {
    // Anchor: 2026-12-02 12:00 PM IST (+05:30)
    const noonDec2 = new Date('2026-12-02T12:00:00+05:30');
    const beforeMidnightDec2 = new Date('2026-12-02T23:59:59+05:30');
    const midnightDec3 = new Date('2026-12-03T00:00:00+05:30');
    const beforeNoonDec3 = new Date('2026-12-03T11:59:59+05:30');
    const noonDec3 = new Date('2026-12-03T12:00:00+05:30');

    expect(getScheduledQuoteIndex(noonDec2)).toBe(0);
    expect(getScheduledQuoteIndex(beforeMidnightDec2)).toBe(0);
    expect(getScheduledQuoteIndex(midnightDec3)).toBe(1);
    expect(getScheduledQuoteIndex(beforeNoonDec3)).toBe(1);
    expect(getScheduledQuoteIndex(noonDec3)).toBe(2);

    // Same timestamp across refreshes / devices yields identical quote
    expect(getScheduledQuoteIndex(new Date('2026-12-02T12:26:03+05:30'))).toBe(0);
    expect(formatQuoteCounter(0)).toBe('Quote 01 / 18');
  });

  it('cycles through all 18 quotes sequentially and wraps back to Quote 1', () => {
    const startMs = new Date('2026-12-02T12:00:00+05:30').getTime();
    const twelveHoursMs = 12 * 60 * 60 * 1000;

    for (let step = 0; step < 36; step++) {
      const d = new Date(startMs + step * twelveHoursMs);
      expect(getScheduledQuoteIndex(d)).toBe(step % 18);
    }

    const slot = getKolkataSlotInfo(new Date('2026-12-03T00:15:00+05:30'));
    expect(slot.dateStr).toBe('2026-12-03');
    expect(slot.slotInDay).toBe(0);
  });
});
