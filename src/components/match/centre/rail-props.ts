import { cache } from 'react';
import { cacheLife } from 'next/cache';
import { connection } from 'next/server';
import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { competitions, fixtures } from '@/lib/db/schema';
import {
  directoryEntries,
  INACTIVE_RAIL_COMPETITION_IDS,
} from '@/lib/constants/competition-directory';
import { getDirectoryCountries } from '@/lib/directory/country';
import type { Locale } from '@/lib/i18n/config';
import ar from '@/lib/i18n/messages/ar.json';
import en from '@/lib/i18n/messages/en.json';
import fr from '@/lib/i18n/messages/fr.json';
import { buildCompetitionRail, type CompetitionRailProps } from './competition-rail-data';

const railCompetitionIds = [
  ...new Set([
    ...directoryEntries('en').map((entry) => entry.competitionId),
    ...INACTIVE_RAIL_COMPETITION_IDS,
  ]),
];

const competitionLabels = { ar: ar.megaMenu, en: en.megaMenu, fr: fr.megaMenu };

// Also shared with the homepage standings logo resolver.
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
      countryCode: competitions.countryCode,
      type: competitions.type,
      name: competitions.name,
      slug: competitions.slug,
    })
    .from(competitions)
    .where(inArray(competitions.id, railCompetitionIds));
}

// Cloudflare builds use empty DB reads. Resolve the shared catalogue at request time.
export const getRailProps = cache(async (locale: Locale): Promise<CompetitionRailProps> => {
  await connection();
  const [coverage, hubs] = await Promise.all([
    getCachedCompetitionDirectoryLogos().catch(() => []),
    getDirectoryCountries(locale).catch(() => []),
  ]);
  return buildCompetitionRail(locale, coverage, hubs, competitionLabels);
});
