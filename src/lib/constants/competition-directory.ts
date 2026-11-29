/**
 * Competition directory for the match-centre left rail (template: Popular competitions, then
 * Browse competitions by type: Leagues, Cups, Tournaments, Qualifiers). Built from the site's competition
 * registry (ALL_ENTRIES), so every row links to an existing competition page.
 */
import type { Locale } from '@/lib/i18n/config';
import { ALL_ENTRIES, buildCompetitionHref, type MegaMenuEntry } from './competitions-mega-menu';
import { getCompetitionFormat, type CompetitionFormatKind } from '@/lib/competitions/formats';

/**
 * Editorial order for a Moroccan audience; the rail shows the active ones in this order (template:
 * "Popular competitions", eight rows, then "Show N more").
 */
export const POPULAR_ORDER = [
  1, 6, 200, 39, 140, 2, 12, 61, 135, 78, 922, 822, 20, 3, 525, 201, 44, 307, 5, 848, 29, 36,
] as const;

export const POPULAR_VISIBLE = 8;

/** Stay in Popular even with no fixture in the rail's ±10 day window (senior World Cup 2026). */
export const ALWAYS_POPULAR_IDS = [1] as const;

/** Tournament competitions listed in the "Tournament editions" dialog. */
export const TOURNAMENT_IDS = [1, 6, 922, 5] as const;

export interface DirectoryEntry {
  competitionId: number;
  labelKey: string;
  countryKey: string;
  href: string;
}

/** One entry per competition id (the registry lists WAFCON twice), visible ones only. */
export function directoryEntries(locale: Locale): DirectoryEntry[] {
  const seen = new Set<number>();
  const out: DirectoryEntry[] = [];
  for (const e of ALL_ENTRIES as MegaMenuEntry[]) {
    if (!e.isCurrentlyVisible || seen.has(e.competitionId)) continue;
    seen.add(e.competitionId);
    out.push({
      competitionId: e.competitionId,
      labelKey: e.labelKey,
      countryKey: e.countryKey,
      href: buildCompetitionHref(e, locale),
    });
  }
  return out;
}

/** Browse groups of the rail, in display order. */
export const RAIL_GROUP_ORDER = ['leagues', 'cups', 'tournaments', 'qualifiers', 'other'] as const;
export type RailGroupId = (typeof RAIL_GROUP_ORDER)[number];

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
  const collator = new Intl.Collator(locale);
  const rank = (id: number) => {
    const i = (POPULAR_ORDER as readonly number[]).indexOf(id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const byGroup = new Map<RailGroupId, T[]>();
  for (const e of entries) {
    const g = railGroupOf(e.id);
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g)!.push(e);
  }
  return RAIL_GROUP_ORDER.filter((g) => byGroup.has(g)).map((id) => ({
    id,
    entries: byGroup
      .get(id)!
      .slice()
      .sort((a, b) => rank(a.id) - rank(b.id) || collator.compare(a.label, b.label)),
  }));
}
