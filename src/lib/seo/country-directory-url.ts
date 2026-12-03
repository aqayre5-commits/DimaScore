import type { Locale } from '@/lib/i18n/config';

export type CountryDirectoryView = 'overview' | 'matches' | 'teams' | 'competitions';
export type CountryDirectoryStatus = 'upcoming' | 'results' | 'live';
export interface CountryDirectorySelection {
  status: CountryDirectoryStatus;
  squad?: number;
  day?: string;
}

export type CountryDirectoryQuery = Partial<
  Record<'view' | 'tab' | 'squad' | 'day', string | string[]>
>;

// API-Football also distinguishes Great Britain's individual football associations.
export function normalizeCountryDirectoryCode(value: string): string | null {
  return /^(?:[a-z]{2}|gb-(?:eng|sct|wls|nir))$/i.test(value) ? value.toUpperCase() : null;
}

export function countriesDirectoryPath(locale: Locale): string {
  return `/${locale}/countries`;
}

export function countryRankingsPath(locale: Locale): string {
  return `${countriesDirectoryPath(locale)}/rankings`;
}

export function nationalTeamsDirectoryPath(locale: Locale): string {
  return `${countriesDirectoryPath(locale)}/national-teams`;
}

export function isCountryDirectoryPath(pathname: string): boolean {
  return /^\/(?:en|fr|ar)\/(?:countries(?:\/(?:national-teams|rankings))?|edition\/maroc|country\/(?:[a-z]{2}|gb-(?:eng|sct|wls|nir)))\/?$/.test(
    pathname,
  );
}

export function countryDirectoryPath(locale: Locale, countryCode: string): string {
  const code = normalizeCountryDirectoryCode(countryCode);
  if (!code) throw new RangeError('Invalid football country code');
  return code === 'MA' ? `/${locale}/edition/maroc` : `/${locale}/country/${code.toLowerCase()}`;
}

function matchStatus(tab: CountryDirectoryQuery['tab']): CountryDirectoryStatus | undefined {
  if (tab === 'fixtures') return 'upcoming';
  return tab === 'live' || tab === 'results' ? tab : undefined;
}

export function countryDirectoryView(query: CountryDirectoryQuery): CountryDirectoryView {
  if (query.view === 'matches' || query.view === 'teams' || query.view === 'competitions') {
    return query.view;
  }
  // Keep the original tab-only links working on the Morocco edition.
  return matchStatus(query.tab) ? 'matches' : 'overview';
}

export function countryDirectorySelection(query: CountryDirectoryQuery): CountryDirectorySelection {
  const status = matchStatus(query.tab) ?? 'upcoming';
  const squad =
    typeof query.squad === 'string' && /^[1-9]\d*$/.test(query.squad) ? Number(query.squad) : NaN;
  const rawDay = typeof query.day === 'string' ? query.day : '';
  const day = /^[1-9]\d{3}-\d{2}-\d{2}$/.test(rawDay) ? new Date(`${rawDay}T12:00:00Z`) : null;

  return {
    status,
    ...(Number.isSafeInteger(squad) && { squad }),
    ...(day &&
      !Number.isNaN(day.getTime()) &&
      day.toISOString().slice(0, 10) === rawDay && { day: rawDay }),
  };
}

/** Filter and section URLs share the base directory's canonical. */
export function countryDirectoryHref(
  basePath: string,
  view: CountryDirectoryView,
  selection?: CountryDirectorySelection,
): string {
  if (view === 'overview') return basePath;
  const query = new URLSearchParams({ view });
  if (view === 'matches' && selection) {
    if (selection.status !== 'upcoming') query.set('tab', selection.status);
    if (selection.squad != null) query.set('squad', String(selection.squad));
    if (selection.day) query.set('day', selection.day);
  }
  return `${basePath}?${query}`;
}
