import { cache } from 'react';
import { cacheLife } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db/client';
import { getRailCompetitionCounts, getRailCompetitionData } from '@/lib/db/queries/match-centre';
import { directoryEntries } from '@/lib/constants/competition-directory';
import { NO_CREST_IDS } from '@/lib/constants/competition-groups';
import { resolveCompetitionLogo } from '@/lib/constants/competition-logos';
import type { Locale } from '@/lib/i18n/config';
import type { CompetitionRailProps, RailEntry } from './CompetitionRail';

async function getCachedRailData() {
  'use cache';
  cacheLife('hours');
  const ids = [...new Set(directoryEntries('en').map((e) => e.competitionId))];
  return getRailCompetitionData(db, ids);
}

/** Live and today badges: refreshed every few minutes, separate from the hourly logo data. */
async function getCachedRailCounts() {
  'use cache';
  cacheLife('minutes');
  const ids = [...new Set(directoryEntries('en').map((e) => e.competitionId))];
  return getRailCompetitionCounts(db, ids);
}

export interface RailCurrent {
  id: number;
  /** Full competition name (rail label). */
  label: string;
  /** Short name for the mobile navbar picker (template: "PL"); falls back to the full name. */
  short: string;
}

/**
 * Props for the left rail (desktop) and the mobile Competitions sheet: every visible competition
 * of the registry with its crest, plus the live and today counts. The grouping (Favourites,
 * Leagues, Cups, National teams) is applied by the rail itself, from the groups in
 * `competition-groups.ts` and the visitor's favourites. Shared by Home, match and competition pages.
 */
async function buildRailProps(
  locale: Locale,
  currentId: number,
): Promise<{ rail: CompetitionRailProps; current: RailCurrent | null }> {
  const [data, counts, t, tMenu] = await Promise.all([
    getCachedRailData(),
    getCachedRailCounts(),
    getTranslations({ locale, namespace: 'matchCentre' }),
    getTranslations({ locale, namespace: 'megaMenu' }),
  ]);
  const entries = directoryEntries(locale);
  const railEntry = (e: (typeof entries)[number]): RailEntry => ({
    id: e.competitionId,
    label: tMenu(e.labelKey),
    href: e.href,
    // Women's and youth competitions use the plain letter mark, not a crest.
    logo: NO_CREST_IDS.has(e.competitionId)
      ? null
      : resolveCompetitionLogo(
          e.competitionId,
          data.logos[e.competitionId] ?? null,
          data.logoStatus[e.competitionId] ?? null,
        ),
  });
  const byId = new Map(entries.map((e) => [e.competitionId, railEntry(e)]));

  const currentEntry = entries.find((e) => e.competitionId === currentId);
  const current: RailCurrent | null = currentEntry
    ? {
        id: currentId,
        label: tMenu(currentEntry.labelKey),
        short: t.has(`rail.short.${currentEntry.labelKey}`)
          ? t(`rail.short.${currentEntry.labelKey}`)
          : tMenu(currentEntry.labelKey),
      }
    : null;

  return {
    current,
    rail: {
      matchesHref: `/${locale}#matches`,
      currentId,
      all: [...byId.values()],
      live: counts.live,
      today: counts.today,
    },
  };
}

/**
 * Request-level dedupe (React `cache`): the competition page asks for the rail from the nav
 * registration, the body and the renderer; they now share one call instead of each awaiting its
 * own, and the body can start it early without a second lookup.
 */
export const getRailProps = cache(buildRailProps);
