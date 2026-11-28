import type { Locale } from '@/lib/i18n/config';
import {
  SITE_TZ,
  formatFeaturedDate,
  formatKickoff,
  formatMatchDate,
  formatMatchTime,
} from '@/lib/utils/date';

export type KickoffTimeFormat = 'time' | 'date' | 'kickoff' | 'featured';

/**
 * Viewer-local (or explicit IANA zone) kickoff formatter.
 * After mount, callers omit `timeZone` so Intl uses the viewer's zone.
 */
export function formatViewerKickoff(
  date: Date,
  locale: Locale,
  format: KickoffTimeFormat,
  dateOptions?: Intl.DateTimeFormatOptions,
  timeZone?: string,
): string {
  switch (format) {
    case 'time':
      return formatMatchTime(date, locale, timeZone);
    case 'date':
      return formatMatchDate(date, locale, dateOptions, timeZone);
    case 'kickoff':
      return formatKickoff(date, locale, timeZone);
    case 'featured':
      return formatFeaturedDate(date, locale, timeZone);
  }
}

/**
 * Server-render / first-paint kickoff: the real time in the site zone (Africa/Casablanca).
 * Deterministic on server and client (fixed zone), so it hydrates cleanly; <LocalTime> then
 * swaps to the viewer's zone after mount. Replaces the old "Sat 00 Jan · 00:00" placeholders
 * that crawlers indexed as the page's date.
 */
export function formatServerKickoff(
  date: Date,
  locale: Locale,
  format: KickoffTimeFormat,
  dateOptions?: Intl.DateTimeFormatOptions,
): string {
  return formatViewerKickoff(date, locale, format, dateOptions, SITE_TZ);
}

/** YYYY-MM-DD for an instant. Omitting `timeZone` uses the runtime's local zone. */
export function kickoffDayKey(date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

/** Calendar day after `key` (a YYYY-MM-DD). */
export function nextDayKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return kickoffDayKey(new Date(Date.UTC(y, m - 1, d + 1, 12)), 'UTC');
}

/**
 * "Today" / "Tomorrow" when labels are provided and the instant falls on that calendar day
 * in `timeZone` (or the runtime zone). Otherwise a short weekday+date, never a zone code.
 */
export function formatViewerDayLine(
  date: Date,
  locale: Locale,
  opts: {
    todayLabel?: string;
    tomorrowLabel?: string;
    now?: Date;
    timeZone?: string;
  } = {},
): string {
  if (opts.todayLabel || opts.tomorrowLabel) {
    const key = kickoffDayKey(date, opts.timeZone);
    const today = kickoffDayKey(opts.now ?? new Date(), opts.timeZone);
    if (opts.todayLabel && key === today) return opts.todayLabel;
    if (opts.tomorrowLabel && key === nextDayKey(today)) return opts.tomorrowLabel;
  }
  return formatMatchDate(
    date,
    locale,
    { weekday: 'short', day: 'numeric', month: 'short' },
    opts.timeZone,
  );
}
