import { and, count, eq, inArray, sql } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { PREMIER_LEAGUE_ID } from '@/lib/competitions/premier-league-featured';
import * as schema from '@/lib/db/schema';
import { parseHex, type ResolvedKitPalette } from './kit-colours';
import { catalogSeasonKits, contrastRatio, contrastSafeNumber, SEASON_KITS } from './season-kits';

// Flat representations of the home colours from these clubs' kit launches and league handbook.
const additionalHomeColours = [
  // Southampton: https://www.southamptonfc.com/en/news/article/saints-launch-2024-25-home-and-away-kits
  { teamId: 41, season: 2024, primary: '#d71920' },
  // Leicester: https://resources.premierleague.com/premierleague/document/2024/07/26/e6332e5a-4ca6-4411-bf01-9f8ab76c6fb4/TM1534-PL_Handbook-and-Collateral-2024-25_25.07_V2.pdf#page=16
  { teamId: 46, season: 2024, primary: '#003090' },
  // Burnley: https://www.burnleyfootballclub.com/media-article/our-2025-26-home-kit-revealed
  { teamId: 44, season: 2025, primary: '#6c1d45' },
  // Leeds: https://www.leedsunited.com/en/news/leeds-united-and-adidas-unveil-2026-27-home-jersey
  { teamId: 63, season: 2026, primary: '#fdf9f9' },
];

function homePalette(primary: string): ResolvedKitPalette {
  let number = contrastSafeNumber(primary);
  if (contrastRatio(primary, number) < 4.5) {
    number = contrastRatio(primary, '#000000') >= 4.5 ? '#000000' : '#ffffff';
  }
  return { primary, number, border: number, source: 'season' };
}

export async function getPremierLeagueHomeKits(
  db: NeonHttpDatabase<typeof schema>,
  season: number,
  teamIds: readonly number[],
) {
  const resolved = new Map<number, ResolvedKitPalette>();
  const missing: number[] = [];
  for (const teamId of new Set(teamIds)) {
    const primary =
      catalogSeasonKits(teamId, season)?.player.home?.primary ??
      additionalHomeColours.find((row) => row.teamId === teamId && row.season === season)?.primary;
    if (primary) resolved.set(teamId, homePalette(primary));
    else missing.push(teamId);
  }
  if (!missing.length) return resolved;

  const { fixtureLineups, fixtures } = schema;
  const primary = sql<string>`lower(${fixtureLineups.colors}->'player'->>'primary')`;
  const samples = await db
    .select({
      teamId: fixtureLineups.teamId,
      season: fixtures.seasonYear,
      primary,
      appearances: count(),
    })
    .from(fixtureLineups)
    .innerJoin(fixtures, eq(fixtures.id, fixtureLineups.fixtureId))
    .where(
      and(
        inArray(fixtureLineups.teamId, missing),
        eq(fixtures.competitionId, PREMIER_LEAGUE_ID),
        eq(fixtures.statusCode, 'FT'),
        eq(fixtures.homeTeamId, fixtureLineups.teamId),
        sql`${fixtureLineups.colors}->'player'->>'source' in ('api', 'correction')`,
        sql`${primary} ~ '^#[0-9a-f]{6}$'`,
      ),
    )
    .groupBy(fixtureLineups.teamId, fixtures.seasonYear, primary);

  const seasonOrder = (a: number, b: number) =>
    Math.abs(a - season) - Math.abs(b - season) || b - a;
  samples.sort(
    (a, b) =>
      seasonOrder(a.season, b.season) ||
      b.appearances - a.appearances ||
      a.primary.localeCompare(b.primary),
  );
  const catalog = [
    ...additionalHomeColours,
    ...SEASON_KITS.flatMap((kit) =>
      kit.player.home
        ? [{ teamId: kit.teamId, season: kit.season, primary: kit.player.home.primary }]
        : [],
    ),
  ].sort((a, b) => seasonOrder(a.season, b.season));

  for (const teamId of missing) {
    const observed = samples.find((row) => row.teamId === teamId);
    const primary =
      (observed?.season === season ? observed.primary : undefined) ??
      catalog.find((row) => row.teamId === teamId)?.primary ??
      observed?.primary;
    const hex = parseHex(primary);
    if (hex) resolved.set(teamId, homePalette(hex));
  }
  return resolved;
}
