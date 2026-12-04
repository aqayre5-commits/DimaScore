import {
  groupRailEntries,
  railCompetitionEntries,
  railCupSection,
  railGroupOf,
  type RailGroupId,
} from '@/lib/constants/competition-directory';
import { resolveCompetitionLogo } from '@/lib/constants/competition-logos';
import { ALL_ENTRIES } from '@/lib/constants/competitions-mega-menu';
import { getCountryNames } from '@/lib/constants/country-names-i18n';
import { locales, type Locale } from '@/lib/i18n/config';
import { flagImageSrc } from '@/lib/logos/flag-src';
import {
  countriesDirectoryPath,
  countryDirectoryPath,
  countryRankingsPath,
  normalizeCountryDirectoryCode,
} from '@/lib/seo/country-directory-url';

export interface RailEntry {
  id: number;
  label: string;
  href: string;
  logo: string | null;
  searchTerms: string[];
}

export interface RailGroup {
  id: RailGroupId;
  entries: RailEntry[];
}

export interface RailCountry {
  code: string;
  label: string;
  flag: string | null;
  hubHref?: string;
  leagues: RailEntry[];
  cups: RailEntry[];
  searchTerms: string[];
}

export interface CompetitionRailProps {
  homeHref: string;
  groups: RailGroup[];
  countries: RailCountry[];
  countriesHref: string;
  rankingsHref: string;
}

interface CompetitionCoverage {
  id: number;
  logo: string | null;
  status: Parameters<typeof resolveCompetitionLogo>[2];
  hasFixture: boolean;
  countryCode: string | null;
  type: string;
  name: Record<string, string>;
  slug: string;
}

interface PublishedCountryHub {
  code: string;
  name: string;
  flagUrl: string | null;
}

type CompetitionLabels = Readonly<Record<Locale, Readonly<Record<string, string>>>>;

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

const countryPriority: Readonly<Partial<Record<string, number>>> = { MA: 0, DZ: 1 };
const federationKeys = new Set(['fifa', 'uefa', 'caf', 'afc', 'ioc']);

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

function baseCountry(code: string, locale: Locale, hub?: PublishedCountryHub): RailCountry {
  const localized = getCountryNames(code);
  const label = hub?.name ?? localized?.[locale] ?? code;
  return {
    code,
    label,
    flag: hub ? hub.flagUrl : code === 'MA' ? '/flags/ma.svg' : flagImageSrc({ countryCode: code }),
    ...(hub && { hubHref: countryDirectoryPath(locale, code) }),
    leagues: [],
    cups: [],
    searchTerms: [...new Set([label, code, ...Object.values(localized ?? {})])],
  };
}

/** Build one covered catalogue for browsing, search and country details. */
export function buildCompetitionRail(
  locale: Locale,
  coverage: readonly CompetitionCoverage[],
  hubs: readonly PublishedCountryHub[],
  labels: CompetitionLabels,
): CompetitionRailProps {
  const byId = new Map(coverage.map((row) => [row.id, row]));
  const coveredInactiveIds = new Set(coverage.filter((row) => row.hasFixture).map((row) => row.id));
  const entries: RailEntry[] = [];
  const domesticMembership = new Map<number, { countryCode: string; group: 'leagues' | 'cups' }>();

  for (const registration of railCompetitionEntries(locale, coveredInactiveIds)) {
    const { competitionId: id, labelKey, countryKey, href } = registration;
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

    const countryCode = normalizeCountryDirectoryCode(mark.countryCode ?? '');
    const group = railGroupOf(id);
    if (!countryCode || federationKeys.has(countryKey)) continue;
    if (
      (group === 'leagues' && mark.type === 'League') ||
      (group === 'cups' && mark.type === 'Cup' && railCupSection(id) === 'domesticCups')
    ) {
      domesticMembership.set(id, { countryCode, group });
    }
  }

  const countries = new Map<string, RailCountry>();
  for (const hub of hubs) {
    const code = normalizeCountryDirectoryCode(hub.code);
    if (code) countries.set(code, baseCountry(code, locale, hub));
  }

  const groups = groupRailEntries(entries, locale).map(withShortlist);
  for (const group of groups) {
    for (const entry of group.entries) {
      const domestic = domesticMembership.get(entry.id);
      if (!domestic) continue;
      const country =
        countries.get(domestic.countryCode) ?? baseCountry(domestic.countryCode, locale);
      country[domestic.group].push(entry);
      countries.set(country.code, country);
    }
  }

  const collator = new Intl.Collator(locale);
  const countryRank = ({ code }: RailCountry) => countryPriority[code] ?? 2;
  return {
    homeHref: `/${locale}`,
    groups,
    countries: [...countries.values()].sort(
      (a, b) =>
        countryRank(a) - countryRank(b) ||
        collator.compare(a.label, b.label) ||
        a.code.localeCompare(b.code),
    ),
    countriesHref: countriesDirectoryPath(locale),
    rankingsHref: countryRankingsPath(locale),
  };
}
