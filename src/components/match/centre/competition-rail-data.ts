import type { Locale } from '@/lib/i18n/config';
import { countriesDirectoryPath } from '@/lib/seo/country-directory-url';
import type { LogoStatus } from '@/lib/logos/status';
import {
  buildOpenRailGroups,
  type CompetitionLabels,
  type OpenRailGroup,
} from './open-competition-rail';

export interface CompetitionRailProps {
  openGroups: OpenRailGroup[];
  countriesHref: string;
}

function normalizedSearch(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\p{M}\u0640]/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function matchesRailSearch(query: string, terms: readonly string[]): boolean {
  const normalizedQuery = normalizedSearch(query);
  if (!normalizedQuery) return true;
  const words = normalizedQuery.split(' ');
  return terms.some((term) => {
    const normalizedTerm = normalizedSearch(term);
    return words.every((word) => normalizedTerm.includes(word));
  });
}

export function buildCompetitionRail(
  locale: Locale,
  logos: readonly { id: number; logo: string | null; status: LogoStatus | null }[],
  labels: CompetitionLabels,
): CompetitionRailProps {
  return {
    openGroups: buildOpenRailGroups(locale, logos, labels),
    countriesHref: countriesDirectoryPath(locale),
  };
}
