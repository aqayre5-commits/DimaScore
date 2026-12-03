import { cache } from 'react';
import { cacheLife } from 'next/cache';
import { connection } from 'next/server';
import { and, eq, gte, inArray, isNotNull, lte, sql } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db/client';
import { competitions, fixtures, seasons } from '@/lib/db/schema';
import {
  directoryEntries,
  groupRailEntries,
  INACTIVE_RAIL_COMPETITION_IDS,
  orderPopularRailCompetitions,
  railCompetitionEntries,
  railCupSection,
  RAIL_NAV_CATEGORY_ORDER,
  type RailCupSectionId,
  type RailNavCategoryId,
} from '@/lib/constants/competition-directory';
import { resolveCompetitionLogo } from '@/lib/constants/competition-logos';
import { getDirectoryCountries } from '@/lib/directory/country';
import {
  countriesDirectoryPath,
  countryDirectoryPath,
  countryRankingsPath,
  nationalTeamsDirectoryPath,
} from '@/lib/seo/country-directory-url';
import type { Locale } from '@/lib/i18n/config';
import { toSiteDateKey } from '@/lib/utils/date';
import type { CompetitionRailProps, RailEntry, RailGroup, RailSection } from './CompetitionRail';

const preferredEntries = {
  leagues: [200, 39, 140],
  domesticCups: [822, 45],
  clubCups: [12, 2],
  tournaments: [6, 1, 4],
  countries: ['MA', 'DZ', 'SN', 'GB-ENG'],
  qualifiers: [29, 32],
} satisfies Record<string, Array<number | string>>;

const railCompetitionIds = [
  ...new Set([
    ...directoryEntries('en').map((entry) => entry.competitionId),
    ...INACTIVE_RAIL_COMPETITION_IDS,
  ]),
];

function prioritiseEntries(entries: RailEntry[], preferred: Array<number | string>) {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const featured: RailEntry[] = [];
  for (const id of preferred) {
    const entry = byId.get(id);
    if (entry) featured.push(entry);
    byId.delete(id);
  }
  return [...featured, ...byId.values()];
}

export async function getCachedCompetitionDirectoryLogos() {
  'use cache';
  cacheLife('hours');
  return db
    .select({
      id: competitions.id,
      logo: competitions.logoUrl,
      status: competitions.logoStatus,
      hasFixture: sql<boolean>`case when ${inArray(competitions.id, INACTIVE_RAIL_COMPETITION_IDS)}
        then exists (${db
          .select({ id: fixtures.id })
          .from(fixtures)
          .where(
            and(
              eq(fixtures.competitionId, competitions.id),
              isNotNull(fixtures.homeTeamId),
              isNotNull(fixtures.awayTeamId),
            ),
          )}) else false end`,
    })
    .from(competitions)
    .where(inArray(competitions.id, railCompetitionIds));
}

async function getCachedRunningEditions(today: string) {
  'use cache';
  cacheLife('hours');

  return db
    .select({ id: seasons.competitionId, year: seasons.year })
    .from(seasons)
    .where(
      and(
        inArray(seasons.competitionId, railCompetitionIds),
        lte(seasons.startDate, today),
        gte(seasons.endDate, today),
      ),
    );
}

/** Share one localized catalogue across desktop and mobile navigation. */
export const getRailProps = cache(async (locale: Locale): Promise<CompetitionRailProps> => {
  // Cloudflare builds run with empty DB reads. Resolve the catalogue at request time.
  await connection();
  const [logos, runningEditions, countries, t, menu, countryLabels] = await Promise.all([
    getCachedCompetitionDirectoryLogos().catch(() => []),
    getCachedRunningEditions(toSiteDateKey(new Date())).catch(() => []),
    getDirectoryCountries(locale).catch(() => []),
    getTranslations({ locale, namespace: 'matchCentre.rail' }),
    getTranslations({ locale, namespace: 'megaMenu' }),
    getTranslations({ locale, namespace: 'countryDirectory' }),
  ]);
  const marks = new Map(logos.map((item) => [item.id, item]));
  const coveredInactiveIds = new Set(
    logos.filter((item) => item.hasFixture).map((item) => item.id),
  );
  const directory = railCompetitionEntries(locale, coveredInactiveIds);
  const directoryById = new Map(directory.map((entry) => [entry.competitionId, entry]));
  const runningIds = new Set<number>();
  for (const { id, year } of runningEditions) {
    const entry = directoryById.get(id);
    if (entry && (entry.editionYear == null || entry.editionYear === year)) runningIds.add(id);
  }
  const worldCup2026Id = directory.find(
    ({ labelKey }) => labelKey === 'worldCup2026',
  )?.competitionId;
  const all = directory.map((entry) => {
    const id = entry.competitionId;
    const mark = marks.get(id);
    return {
      id,
      label: menu(entry.labelKey),
      href: entry.href,
      countryKey: entry.countryKey,
      logo: resolveCompetitionLogo(id, mark?.logo ?? null, mark?.status ?? null),
    };
  });
  const popularCompetitionIds = orderPopularRailCompetitions(all, locale, runningIds)
    .map(({ id }) => id)
    .filter((id) => id !== worldCup2026Id);
  const countryEntries = countries.map((country) => ({
    id: country.code,
    countryCode: country.code,
    label: country.name,
    href: countryDirectoryPath(locale, country.code),
    logo: country.flagUrl,
  }));
  const byCategory = new Map(groupRailEntries(all, locale).map(({ id, entries }) => [id, entries]));
  const cupSections = (['domesticCups', 'clubCups'] as const).flatMap((id: RailCupSectionId) => {
    const entries = (byCategory.get('cups') ?? []).filter(
      (entry) => railCupSection(entry.id) === id,
    );
    return entries.length
      ? [
          {
            id,
            label: t(`subgroup.${id}`),
            entries: prioritiseEntries(entries, preferredEntries[id]),
            previewSize: preferredEntries[id].length,
          },
        ]
      : [];
  });
  const groups = RAIL_NAV_CATEGORY_ORDER.flatMap((id: RailNavCategoryId): RailGroup[] => {
    const entries = id === 'countries' ? countryEntries : (byCategory.get(id) ?? []);
    if (!entries.length && id !== 'countries') return [];
    const preferred = id === 'cups' || id === 'other' ? [] : preferredEntries[id];
    const sections: RailSection[] =
      id === 'cups'
        ? cupSections
        : [
            {
              entries: prioritiseEntries(entries, preferred),
              previewSize: preferred.length || undefined,
            },
          ];
    if (id === 'countries') {
      sections.unshift({
        id: 'directory',
        entries: [
          {
            id: 'fifa-rankings',
            label: countryLabels('rankings'),
            href: countryRankingsPath(locale),
            logo: null,
            icon: 'rankings',
          },
        ],
      });
    }
    return [
      {
        id,
        label: t(`group.${id}`),
        directory:
          id === 'countries'
            ? { href: countriesDirectoryPath(locale), label: t('allCountries') }
            : undefined,
        sections,
      },
    ];
  });
  return {
    homeHref: `/${locale}`,
    nationalTeams: { href: nationalTeamsDirectoryPath(locale), label: countryLabels('teams') },
    popularCompetitionIds,
    groups,
    labels: {
      nav: t('navigation'),
      overall: t('overall'),
      favourites: t('favourites'),
      noFavourites: t('noFavourites'),
      popular: t('popular'),
      viewAllPopular: t('viewAllPopular', { count: popularCompetitionIds.length }),
      back: t('back'),
      viewMore: t('viewMore'),
    },
  };
});
