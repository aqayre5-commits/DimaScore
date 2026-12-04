import {
  allowedSeasons,
  knownEditionWindow,
  publicEditionYears,
  seasonRetention,
} from './allowed-seasons';
import { toSiteDateKey } from '@/lib/utils/date';

export interface PopularEdition {
  year: number;
  isCurrent: boolean;
  fixtureCount: number;
  startDate: string | null;
  endDate: string | null;
  firstFixtureDate: string | null;
  lastFixtureDate: string | null;
}

function oneCalendarMonthAfter(date: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const nextMonthLastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, nextMonthLastDay)))
    .toISOString()
    .slice(0, 10);
}

function isInPopularWindow(competitionId: number, edition: PopularEdition, today: string) {
  const published = knownEditionWindow(competitionId, edition.year);
  const startDate = edition.startDate ?? published?.start ?? edition.firstFixtureDate;
  // A published tournament window is stronger than a stray fixture outside the edition.
  // When there is no published window, scheduled matches can extend an incomplete feed.
  const latestScheduledDate = published?.end ?? edition.lastFixtureDate;
  const endDate =
    latestScheduledDate && (!edition.endDate || latestScheduledDate > edition.endDate)
      ? latestScheduledDate
      : edition.endDate;

  const expiresOn = endDate && oneCalendarMonthAfter(endDate);

  return (
    startDate != null &&
    endDate != null &&
    startDate <= endDate &&
    startDate <= today &&
    expiresOn != null &&
    today <= expiresOn
  );
}

/** Match the edition linked by a named hub, or find the latest eligible public edition. */
export function selectPopularEdition(
  competitionId: number,
  namedYear: number | undefined,
  editions: readonly PopularEdition[],
  now: Date,
): { year: number; needsYearPath: boolean } | null {
  if (editions.length === 0) return null;
  const today = toSiteDateKey(now);
  if (namedYear != null) {
    const edition = editions.find(({ year }) => year === namedYear);
    return edition && isInPopularWindow(competitionId, edition, today)
      ? { year: namedYear, needsYearPath: false }
      : null;
  }

  const available = [...editions].sort((a, b) => b.year - a.year);
  const currentYear =
    seasonRetention(competitionId) === 'latest-only'
      ? (allowedSeasons(competitionId, available, now)[0] ?? null)
      : (available.find(({ isCurrent }) => isCurrent)?.year ??
        available.find(({ fixtureCount }) => fixtureCount > 0)?.year ??
        null);
  const publicYears = new Set(publicEditionYears(competitionId, available, currentYear, now));
  const selected = available.find(
    (edition) => publicYears.has(edition.year) && isInPopularWindow(competitionId, edition, today),
  );
  return selected ? { year: selected.year, needsYearPath: selected.year !== currentYear } : null;
}
