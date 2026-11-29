import type { Locale } from '@/lib/i18n/config';
import {
  countryDirectoryHref,
  countryDirectoryPath,
  type CountryDirectorySelection,
  type CountryDirectoryView,
} from './country-directory-url';

export {
  countryDirectoryView as moroccoDirectoryView,
  countryDirectorySelection as moroccoDirectorySelection,
  type CountryDirectoryQuery as MoroccoDirectoryQuery,
  type CountryDirectorySelection as MoroccoDirectorySelection,
  type CountryDirectoryStatus as MoroccoDirectoryStatus,
  type CountryDirectoryView as MoroccoDirectoryView,
} from './country-directory-url';

export type MatchTab = 'all' | 'live' | 'upcoming' | 'results';

export function moroccoMatchTab(value: string | string[] | null | undefined): MatchTab {
  if (value === 'fixtures') return 'upcoming';
  if (value === 'live' || value === 'results') return value;
  return 'all';
}

/** Existing links to filtered Morocco fixtures stay valid. */
export function moroccoEditionHref(locale: Locale, tab: MatchTab = 'all'): string {
  const path = countryDirectoryPath(locale, 'MA');
  return tab === 'all' ? path : `${path}?tab=${tab === 'upcoming' ? 'fixtures' : tab}`;
}

export function moroccoDirectoryHref(
  locale: Locale,
  view: CountryDirectoryView,
  selection?: CountryDirectorySelection,
): string {
  return countryDirectoryHref(moroccoEditionHref(locale), view, selection);
}
