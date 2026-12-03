import { cache } from 'react';
import { cacheLife } from 'next/cache';
import { connection } from 'next/server';
import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db/client';
import { competitions, fixtures } from '@/lib/db/schema';
import {
  directoryEntries,
  groupRailEntries,
  INACTIVE_RAIL_COMPETITION_IDS,
  railCompetitionEntries,
  railCupSection,
  RAIL_NAV_CATEGORY_ORDER,
  type RailCupSectionId,
  type RailNavCategoryId,
} from '@/lib/constants/competition-directory';
import { resolveCompetitionLogo } from '@/lib/constants/competition-logos';
import { getCountryLabel } from '@/lib/constants/country-slugs';
import { getDirectoryCountries } from '@/lib/directory/country';
import {
  countriesDirectoryPath,
  countryDirectoryPath,
  countryRankingsPath,
} from '@/lib/seo/country-directory-url';
import type { Locale } from '@/lib/i18n/config';
import type { CompetitionRailProps, RailEntry, RailGroup, RailSection } from './CompetitionRail';
import { getFootballHubRailGroup } from './rail-football-hubs';

const preferredEntries = {
  leagues: [200, 39, 140],
  domesticCups: [822, 45],
  clubCups: [12, 2],
  tournaments: [6, 1, 4],
  countries: ['MA', 'DZ', 'SN', 'GB-ENG'],
  qualifiers: [29, 32],
} satisfies Record<string, Array<number | string>>;

function previewOrder(entries: RailEntry[], preferred: Array<number | string>) {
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
  const ids = [
    ...directoryEntries('en').map((entry) => entry.competitionId),
    ...INACTIVE_RAIL_COMPETITION_IDS,
  ];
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
    .where(inArray(competitions.id, ids));
}

/** Share one localized catalogue across the common rail and the full category directories. */
export const getRailProps = cache(async (locale: Locale): Promise<CompetitionRailProps> => {
  // Cloudflare builds run with empty DB reads. Resolve the catalogue at request time.
  await connection();
  const [logos, countries, t, menu, englishMenu, hubs, countryLabels] = await Promise.all([
    getCachedCompetitionDirectoryLogos().catch(() => []),
    getDirectoryCountries(locale).catch(() => []),
    getTranslations({ locale, namespace: 'matchCentre.rail' }),
    getTranslations({ locale, namespace: 'megaMenu' }),
    getTranslations({ locale: 'en', namespace: 'megaMenu' }),
    getFootballHubRailGroup(locale),
    getTranslations({ locale, namespace: 'countryDirectory' }),
  ]);
  const marks = new Map(logos.map((item) => [item.id, item]));
  const coveredInactiveIds = new Set(
    logos.filter((item) => item.hasFixture).map((item) => item.id),
  );
  const directory = railCompetitionEntries(locale, coveredInactiveIds);
  const all = directory.map((entry) => {
    const id = entry.competitionId;
    const mark = marks.get(id);
    const label = menu(entry.labelKey);
    const englishName = englishMenu(entry.labelKey);
    return {
      id,
      label,
      href: entry.href,
      logo: resolveCompetitionLogo(id, mark?.logo ?? null, mark?.status ?? null),
      area: getCountryLabel(entry.countryKey, locale),
      aliases: [englishName, getCountryLabel(entry.countryKey, 'en')].filter(
        (name) => name !== label,
      ),
    };
  });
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
            entries: previewOrder(entries, preferredEntries[id]),
            previewSize: 2,
          },
        ]
      : [];
  });
  const groups = RAIL_NAV_CATEGORY_ORDER.flatMap((id: RailNavCategoryId): RailGroup[] => {
    const entries = id === 'countries' ? countryEntries : (byCategory.get(id) ?? []);
    if (!entries.length && id !== 'countries') return [];
    const preferred = id === 'cups' || id === 'other' ? [] : preferredEntries[id];
    const preview = {
      entries: previewOrder(entries, preferred),
      previewSize: preferred.length || 3,
    };
    const sections: RailSection[] = id === 'cups' ? cupSections : [preview];
    if (id === 'countries') {
      sections.unshift({
        id: 'rankings',
        previewSize: 1,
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
        href: id === 'countries' ? countriesDirectoryPath(locale) : `/${locale}/competitions/${id}`,
        allLabel: t(`all.${id}`),
        sections,
      },
    ];
  });
  return {
    homeHref: `/${locale}`,
    groups: [...groups, hubs],
    labels: {
      nav: t('navigation'),
      overall: t('overall'),
      favourites: t('favourites'),
      noFavourites: t('noFavourites'),
      find: t('search'),
      searchPlaceholder: t('searchPlaceholder'),
      noResults: t('noResults'),
    },
  };
});
