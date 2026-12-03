/**
 * Shared competition catalogue, built from the site's competition registry so every row links
 * to an existing competition page.
 */
import type { Locale } from '@/lib/i18n/config';
import { ALL_ENTRIES, buildCompetitionHref, type MegaMenuEntry } from './competitions-mega-menu';
import { findEditionYearBySlug, getCupContent } from './cup-content';
import { getCompetitionFormat, type CompetitionFormatKind } from '@/lib/competitions/formats';

/** Editorial order for a Moroccan audience, shared by the directory and homepage ranking. */
export const POPULAR_ORDER = [
  1, 6, 200, 39, 140, 2, 12, 61, 135, 78, 922, 822, 20, 3, 525, 201, 44, 307, 5, 848, 29, 36,
] as const;

const popularRank = new Map<number, number>(POPULAR_ORDER.map((id, index) => [id, index]));

/** Editorial picks lead, then the full catalogue follows in localized alphabetical order. */
export function orderRailCompetitions<T extends { id: number; label: string }>(
  entries: readonly T[],
  locale: Locale,
): T[] {
  const collator = new Intl.Collator(locale);
  const rank = (id: number) => popularRank.get(id) ?? Number.MAX_SAFE_INTEGER;
  return [...entries].sort(
    (a, b) => rank(a.id) - rank(b.id) || collator.compare(a.label, b.label) || a.id - b.id,
  );
}

// The regional domestic competitions covered by the site, including its Turkish coverage.
const menaCountryKeys = new Set([
  'algerie',
  'tunisie',
  'egypte',
  'arabie-saoudite',
  'emirats',
  'turquie',
]);

function popularAudiencePriority({ id, countryKey }: { id: number; countryKey: string }) {
  if (countryKey === 'maroc') return 0;
  if (countryKey === 'caf' || id === 29) return 1; // African World Cup qualification
  if (menaCountryKeys.has(countryKey) || countryKey === 'afc' || id === 30) return 2;
  return 3;
}

/** Running editions lead, with the same audience and editorial ranking in both parts. */
export function orderPopularRailCompetitions<
  T extends { id: number; label: string; countryKey: string },
>(entries: readonly T[], locale: Locale, runningIds: ReadonlySet<number>): T[] {
  return orderRailCompetitions(entries, locale).sort(
    (a, b) =>
      Number(runningIds.has(b.id)) - Number(runningIds.has(a.id)) ||
      popularAudiencePriority(a) - popularAudiencePriority(b),
  );
}

export interface DirectoryEntry {
  competitionId: number;
  labelKey: string;
  countryKey: string;
  href: string;
}

function directoryEntry(entry: MegaMenuEntry, locale: Locale): DirectoryEntry {
  return {
    competitionId: entry.competitionId,
    labelKey: entry.labelKey,
    countryKey: entry.countryKey,
    href: buildCompetitionHref(entry, locale),
  };
}

/** One entry per competition id (the registry lists WAFCON twice), visible ones only. */
export function directoryEntries(locale: Locale): DirectoryEntry[] {
  const seen = new Set<number>();
  const out: DirectoryEntry[] = [];
  for (const e of ALL_ENTRIES) {
    if (!e.isCurrentlyVisible || seen.has(e.competitionId)) continue;
    seen.add(e.competitionId);
    out.push(directoryEntry(e, locale));
  }
  return out;
}

export const INACTIVE_RAIL_COMPETITION_IDS = [
  ...new Set(
    ALL_ENTRIES.filter((entry) => !entry.isCurrentlyVisible).map((entry) => entry.competitionId),
  ),
];

/** The rail also includes registered inactive hubs with stored fixtures and prefers current cup editions. */
export function railCompetitionEntries(
  locale: Locale,
  coveredInactiveIds: ReadonlySet<number>,
): (DirectoryEntry & { editionYear?: number })[] {
  const byId = new Map<number, MegaMenuEntry>();
  for (const entry of ALL_ENTRIES) {
    const { competitionId } = entry;
    if (!entry.isCurrentlyVisible && !coveredInactiveIds.has(competitionId)) continue;
    if (
      !byId.has(competitionId) ||
      getCupContent(competitionId)?.slugs.includes(entry.slugs[locale])
    ) {
      byId.set(competitionId, entry);
    }
  }

  const seen = new Set<string>();
  return [...byId.values()].flatMap((entry) => {
    const destination = directoryEntry(entry, locale);
    if (seen.has(destination.href)) return [];
    seen.add(destination.href);
    const editionYear = findEditionYearBySlug(entry.competitionId, entry.slugs[locale]);
    return [{ ...destination, editionYear }];
  });
}

/** Browse groups of the rail, in display order. */
export const RAIL_GROUP_ORDER = ['leagues', 'cups', 'tournaments', 'qualifiers', 'other'] as const;
export type RailGroupId = (typeof RAIL_GROUP_ORDER)[number];
export const RAIL_NAV_CATEGORY_ORDER = [
  'leagues',
  'cups',
  'tournaments',
  'countries',
  'qualifiers',
  'other',
] as const;
export type RailNavCategoryId = (typeof RAIL_NAV_CATEGORY_ORDER)[number];
export type RailCupSectionId = 'domesticCups' | 'clubCups';

export function railCupSection(id: number): RailCupSectionId {
  return getCompetitionFormat(id)?.kind === 'domestic-cup' ? 'domesticCups' : 'clubCups';
}

/**
 * Which Browse group a competition belongs to, from the format registry the competition pages
 * already use (`getCompetitionFormat(id).kind`, src/lib/competitions/formats.ts):
 *   league                                 → Leagues
 *   domestic-cup, league-phase-knockout    → Cups (domestic cups and the continental club cups)
 *   finals-tournament, tiered-groups       → Tournaments (World Cup, AFCON, Euro, Nations League ...)
 *   qualifiers                             → Qualifiers
 *   friendlies, or no format row           → Other (nothing is guessed into a group)
 */
const GROUP_OF_KIND: Record<CompetitionFormatKind, RailGroupId> = {
  league: 'leagues',
  'domestic-cup': 'cups',
  'league-phase-knockout': 'cups',
  'finals-tournament': 'tournaments',
  'tiered-groups': 'tournaments',
  qualifiers: 'qualifiers',
  friendlies: 'other',
};

export function railGroupOf(competitionId: number): RailGroupId {
  const kind = getCompetitionFormat(competitionId)?.kind;
  return kind ? GROUP_OF_KIND[kind] : 'other';
}

/**
 * Splits rail entries into the Browse groups. Every entry lands in exactly one group, so nothing
 * disappears. Within a group the editorial `POPULAR_ORDER` comes first, then the rest A to Z.
 * Empty groups are left out.
 */
export function groupRailEntries<T extends { id: number; label: string }>(
  entries: readonly T[],
  locale: Locale,
): Array<{ id: RailGroupId; entries: T[] }> {
  const byGroup = new Map<RailGroupId, T[]>();
  for (const e of orderRailCompetitions(entries, locale)) {
    const g = railGroupOf(e.id);
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g)!.push(e);
  }
  return RAIL_GROUP_ORDER.filter((g) => byGroup.has(g)).map((id) => ({
    id,
    entries: byGroup.get(id)!,
  }));
}
