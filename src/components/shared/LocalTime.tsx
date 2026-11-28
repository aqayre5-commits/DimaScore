'use client';

import { useSyncExternalStore } from 'react';
import type { Locale } from '@/lib/i18n/config';
import { SITE_TZ } from '@/lib/utils/date';
import {
  formatServerKickoff,
  formatViewerDayLine,
  formatViewerKickoff,
  type KickoffTimeFormat,
} from '@/lib/utils/local-time';

interface Props {
  date: Date | string;
  locale: Locale;
  format: KickoffTimeFormat;
  /** Only used with format="date" — forwarded to formatMatchDate. */
  dateOptions?: Intl.DateTimeFormatOptions;
  className?: string;
  /** With format="date", used when the instant falls on today in the active zone. */
  todayLabel?: string;
  tomorrowLabel?: string;
}

const emptySubscribe = () => () => {};

/**
 * SSR + first client paint use Africa/Casablanca (no zone code) so hydration is deterministic.
 * After mount, Intl uses the viewer's zone. Dates follow that zone too (a late UTC kick-off can
 * fall on the next local day).
 */
export function useViewerTimeZone(): string | undefined {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  return mounted ? undefined : SITE_TZ;
}

export function LocalTime({
  date,
  locale,
  format,
  dateOptions,
  className,
  todayLabel,
  tomorrowLabel,
}: Props) {
  const timeZone = useViewerTimeZone();
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const iso = d.toISOString();
  const text =
    todayLabel || tomorrowLabel
      ? formatViewerDayLine(d, locale, {
          todayLabel,
          tomorrowLabel,
          timeZone,
        })
      : timeZone
        ? formatServerKickoff(d, locale, format, dateOptions)
        : formatViewerKickoff(d, locale, format, dateOptions);

  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {text}
    </time>
  );
}
