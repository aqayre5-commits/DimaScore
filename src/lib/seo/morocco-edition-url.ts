import type { Locale } from '@/lib/i18n/config';

export type MatchTab = 'all' | 'live' | 'upcoming' | 'results';

export function moroccoMatchTab(value: string | string[] | null | undefined): MatchTab {
  if (value === 'fixtures') return 'upcoming';
  if (value === 'live' || value === 'results') return value;
  return 'all';
}

/** The fixtures, results and live views filter the same Morocco match board. */
export function moroccoEditionHref(locale: Locale, tab: MatchTab = 'all'): string {
  const path = `/${locale}/edition/maroc`;
  return tab === 'all' ? path : `${path}?tab=${tab === 'upcoming' ? 'fixtures' : tab}`;
}
