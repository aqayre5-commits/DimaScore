import {
  groupRailEntries,
  railCompetitionEntries,
  type RailGroupId,
} from '@/lib/constants/competition-directory';
import { resolveCompetitionLogo } from '@/lib/constants/competition-logos';
import { ALL_ENTRIES } from '@/lib/constants/competitions-mega-menu';
import { locales, type Locale } from '@/lib/i18n/config';
import { countriesDirectoryPath } from '@/lib/seo/country-directory-url';
import {
  buildOpenRailGroups,
  type CompetitionLabels,
  type OpenRailGroup,
  type RailEntry,
} from './open-competition-rail';

export type { RailEntry } from './open-competition-rail';

export interface RailGroup {
  id: RailGroupId;
  entries: RailEntry[];
}

export interface CompetitionRailProps {
  groups: RailGroup[];
  openGroups: OpenRailGroup[];
  countriesHref: string;
}

interface CompetitionCoverage {
  id: number;
  logo: string | null;
  status: Parameters<typeof resolveCompetitionLogo>[2];
  hasFixture: boolean;
  name: Record<string, string>;
  slug: string;
}

const shortlists = {
  leagues: [200, 39, 140, 186],
  cups: [822, 12, 2, 45],
} satisfies Partial<Record<RailGroupId, number[]>>;

const englishRailNames: Readonly<Partial<Record<number, string>>> = {
  2: 'UEFA Champions League',
  140: 'La Liga',
  186: 'Algerian Ligue 1',
  822: 'Moroccan Throne Cup',
};

const extraCompetitionAliases: Readonly<Partial<Record<number, string[]>>> = {
  1: ['FIFA World Cup'],
  2: ['UCL'],
  12: ['CAF CL'],
  39: ['EPL', 'English Premier League'],
  822: ['Throne Cup'],
};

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

function withShortlist(group: RailGroup): RailGroup {
  if (group.id !== 'leagues' && group.id !== 'cups') return group;
  const featured = new Map(shortlists[group.id].map((id, index) => [id, index]));
  const rank = (id: number) => featured.get(id) ?? featured.size;
  return { ...group, entries: [...group.entries].sort((a, b) => rank(a.id) - rank(b.id)) };
}

/** Assemble the independent catalogues for the navbar and the full competition rail. */
export function buildCompetitionRail(
  locale: Locale,
  coverage: readonly CompetitionCoverage[],
  labels: CompetitionLabels,
): CompetitionRailProps {
  const byId = new Map(coverage.map((row) => [row.id, row]));
  const coveredInactiveIds = new Set(coverage.filter((row) => row.hasFixture).map((row) => row.id));
  const entries: RailEntry[] = [];

  for (const registration of railCompetitionEntries(locale, coveredInactiveIds)) {
    const { competitionId: id, labelKey, href } = registration;
    const mark = byId.get(id);
    if (!mark) continue;

    const label =
      (locale === 'en' && englishRailNames[id]) ||
      labels[locale][labelKey] ||
      mark.name[locale] ||
      mark.name.en ||
      String(id);
    const aliases = ALL_ENTRIES.filter((entry) => entry.competitionId === id).flatMap((entry) =>
      locales.flatMap((language) => [labels[language][entry.labelKey], entry.slugs[language]]),
    );
    entries.push({
      id,
      label,
      href,
      logo: resolveCompetitionLogo(id, mark.logo, mark.status),
      searchTerms: [
        ...new Set(
          [
            label,
            englishRailNames[id],
            mark.slug,
            ...Object.values(mark.name),
            ...aliases,
            ...(extraCompetitionAliases[id] ?? []),
          ].filter((term): term is string => Boolean(term)),
        ),
      ],
    });
  }

  return {
    groups: groupRailEntries(entries, locale).map(withShortlist),
    openGroups: buildOpenRailGroups(locale, coverage, labels),
    countriesHref: countriesDirectoryPath(locale),
  };
}
