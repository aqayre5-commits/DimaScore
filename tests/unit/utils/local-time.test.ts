import { describe, expect, it } from 'vitest';
import {
  formatServerKickoff,
  formatViewerDayLine,
  formatViewerKickoff,
  kickoffDayKey,
  nextDayKey,
} from '@/lib/utils/local-time';

/** 2026-09-07 19:00 UTC — a known instant (Casablanca still UTC+1). */
const ISO = '2026-09-07T19:00:00.000Z';
/** Late evening UTC, used to test the calendar-day rollover. */
const LATE = '2026-11-28T23:30:00.000Z';

const ZONE_CODE = /\b(WET|WEST|GMT|UTC|BST|CET|CEST|EET|EEST|EST|EDT|AST|ADT)\b/;

describe('formatViewerKickoff', () => {
  it('formats viewer-local time without a fixed zone', () => {
    const text = formatViewerKickoff(new Date(ISO), 'en', 'time');
    expect(text).toMatch(/^\d{2}:\d{2}$/);
    expect(text).not.toMatch(ZONE_CODE);
  });

  it('uses explicit IANA zones and never emits a zone code', () => {
    const d = new Date(ISO);
    expect(formatViewerKickoff(d, 'en', 'time', undefined, 'Africa/Casablanca')).toBe('20:00');
    expect(formatViewerKickoff(d, 'en', 'time', undefined, 'Europe/London')).toBe('20:00'); // BST
    expect(formatViewerKickoff(d, 'en', 'time', undefined, 'Asia/Riyadh')).toBe('22:00');
    expect(formatViewerKickoff(d, 'en', 'time', undefined, 'America/New_York')).toBe('15:00'); // EDT
    expect(formatViewerKickoff(d, 'en', 'time', undefined, 'UTC')).toBe('19:00');
    for (const tz of ['Africa/Casablanca', 'Europe/London', 'Asia/Riyadh', 'America/New_York']) {
      for (const format of ['time', 'date', 'kickoff', 'featured'] as const) {
        expect(formatViewerKickoff(d, 'en', format, undefined, tz)).not.toMatch(ZONE_CODE);
        expect(formatViewerKickoff(d, 'fr', format, undefined, tz)).not.toMatch(ZONE_CODE);
        expect(formatViewerKickoff(d, 'ar', format, undefined, tz)).not.toMatch(ZONE_CODE);
      }
    }
  });

  it('rolls the calendar date when the viewer is ahead of UTC', () => {
    const d = new Date(LATE);
    expect(formatViewerKickoff(d, 'en', 'kickoff', undefined, 'Europe/London')).toBe(
      'Sat 28 Nov · 23:30',
    );
    expect(formatViewerKickoff(d, 'en', 'kickoff', undefined, 'America/New_York')).toBe(
      'Sat 28 Nov · 18:30',
    );
    expect(formatViewerKickoff(d, 'en', 'kickoff', undefined, 'Asia/Riyadh')).toBe(
      'Sun 29 Nov · 02:30',
    );
    expect(kickoffDayKey(d, 'Europe/London')).toBe('2026-11-28');
    expect(kickoffDayKey(d, 'Asia/Riyadh')).toBe('2026-11-29');
    expect(kickoffDayKey(d, 'America/New_York')).toBe('2026-11-28');
  });

  it('Arabic keeps the ar-MA numeral style (Western digits, like the rest of the site)', () => {
    const text = formatViewerKickoff(new Date(ISO), 'ar', 'time', undefined, 'Asia/Riyadh');
    expect(text).toMatch(/22:00/);
    expect(text).not.toMatch(/[٠-٩]/);
  });

  it('server render shows the real Casablanca kickoff, never a 00:00 / 00 Jan placeholder or zone code', () => {
    const d = new Date(ISO);
    expect(formatServerKickoff(d, 'en', 'time')).toBe('20:00');
    for (const locale of ['fr', 'en', 'ar'] as const) {
      for (const format of ['time', 'date', 'kickoff', 'featured'] as const) {
        const text = formatServerKickoff(d, locale, format);
        expect(text).not.toMatch(/00 Jan|00:00/i);
        expect(text).not.toMatch(ZONE_CODE);
      }
    }
    expect(formatServerKickoff(d, 'fr', 'kickoff')).toMatch(/7.*20:00/);
  });

  it('server render is deterministic regardless of the process time zone', () => {
    const a = formatServerKickoff(new Date(ISO), 'fr', 'kickoff');
    const b = formatViewerKickoff(new Date(ISO), 'fr', 'kickoff', undefined, 'Africa/Casablanca');
    expect(a).toBe(b);
  });
});

describe('formatViewerDayLine', () => {
  const now = new Date('2026-11-28T12:00:00.000Z');

  it('says Today / Tomorrow in the viewer zone, and rolls the date when needed', () => {
    const late = new Date(LATE);
    expect(
      formatViewerDayLine(late, 'en', {
        todayLabel: 'Today',
        tomorrowLabel: 'Tomorrow',
        now,
        timeZone: 'Europe/London',
      }),
    ).toBe('Today');
    expect(
      formatViewerDayLine(late, 'en', {
        todayLabel: 'Today',
        tomorrowLabel: 'Tomorrow',
        now,
        timeZone: 'Asia/Riyadh',
      }),
    ).toBe('Tomorrow');
    expect(formatViewerDayLine(late, 'en', { now, timeZone: 'Asia/Riyadh' })).toBe('Sun 29 Nov');
  });

  it('nextDayKey crosses month boundaries', () => {
    expect(nextDayKey('2026-11-30')).toBe('2026-12-01');
  });
});
