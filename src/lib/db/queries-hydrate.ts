/**
 * Shared batch hydration helpers for fixtures.
 * Extracted so multiple query modules can reuse without duplication.
 */
import { inArray, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import * as schema from './schema';
import type { FixtureWithTeams } from './queries';
import { applyFixtureScoreCorrection } from './fixture-score-corrections';
import { usableLogoUrl, type LogoStatus } from '@/lib/logos/status';
import { resolveTeamLogo } from '@/lib/constants/team-logos';
import { countryFlagSrc, nationalFlagCountry } from '@/lib/logos/flag-src';

export type TeamSnapshot = {
  id: number;
  slug: string;
  name: Record<string, string>;
  shortName: Record<string, string>;
  code: string | null;
  countryCode: string | null;
  logoUrl: string | null;
  logoStatus?: LogoStatus | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  isNational: boolean | null;
  nationalCategory?: 'men' | 'women' | null;
  ageGroup?: number | null;
};

export type VenueSnapshot = {
  id: number;
  name: string | null;
  city: string | null;
};

/**
 * Hydrate an array of raw fixture rows with team + venue data in batch.
 * Collects all distinct team IDs and venue IDs, runs ONE team query and
 * ONE venue query, then assembles in memory. Total: fixtures query + 2.
 */
export async function hydrateFixtures(
  db: NeonHttpDatabase<typeof schema>,
  fixtures: (typeof schema.fixtures.$inferSelect)[],
): Promise<FixtureWithTeams[]> {
  if (fixtures.length === 0) return [];

  const teamIdSet = new Set<number>();
  const venueIdSet = new Set<number>();
  for (const f of fixtures) {
    if (f.homeTeamId != null) teamIdSet.add(f.homeTeamId);
    if (f.awayTeamId != null) teamIdSet.add(f.awayTeamId);
    if (f.venueId != null) venueIdSet.add(f.venueId);
  }

  const [teamsMap, venuesMap] = await Promise.all([
    getTeamsMap(db, [...teamIdSet]),
    getVenuesMap(db, [...venueIdSet]),
  ]);

  return fixtures.map(applyFixtureScoreCorrection).map((f) => ({
    id: f.id,
    liveRevision: f.liveRevision,
    scoreRevision: f.scoreRevision,
    eventsRevision: f.eventsRevision,
    minute: f.minute,
    extraMinute: f.extraMinute,
    round: f.round,
    roundNumber: f.roundNumber,
    kickoffAt: f.kickoffAt,
    statusCode: f.statusCode,
    homeTeamId: f.homeTeamId,
    awayTeamId: f.awayTeamId,
    homeScore: f.homeScore,
    awayScore: f.awayScore,
    homeScoreHt: f.homeScoreHt,
    awayScoreHt: f.awayScoreHt,
    homeScorePen: f.homeScorePen,
    awayScorePen: f.awayScorePen,
    venueId: f.venueId,
    homeTeam: f.homeTeamId ? (teamsMap.get(f.homeTeamId) ?? null) : null,
    awayTeam: f.awayTeamId ? (teamsMap.get(f.awayTeamId) ?? null) : null,
    venue: f.venueId ? (venuesMap.get(f.venueId) ?? null) : null,
  }));
}

export async function getTeamsMap(
  db: NeonHttpDatabase<typeof schema>,
  teamIds: number[],
): Promise<Map<number, TeamSnapshot>> {
  if (teamIds.length === 0) return new Map();

  const parent = alias(schema.teams, 'parent_team');
  const teams = await db
    .select({
      id: schema.teams.id,
      slug: schema.teams.slug,
      name: schema.teams.name,
      shortName: schema.teams.shortName,
      code: schema.teams.code,
      countryCode: schema.teams.countryCode,
      logoUrl: schema.teams.logoUrl,
      logoStatus: schema.teams.logoStatus,
      parentLogoUrl: parent.logoUrl,
      parentLogoStatus: parent.logoStatus,
      primaryColor: schema.teams.primaryColor,
      secondaryColor: schema.teams.secondaryColor,
      parentPrimary: parent.primaryColor,
      parentSecondary: parent.secondaryColor,
      isNational: schema.teams.isNational,
      nationalCategory: schema.teams.nationalCategory,
      ageGroup: schema.teams.ageGroup,
    })
    .from(schema.teams)
    .leftJoin(parent, eq(schema.teams.parentTeamId, parent.id))
    .where(inArray(schema.teams.id, teamIds));

  const map = new Map<number, TeamSnapshot>();
  for (const t of teams) {
    const nationalCountry = nationalFlagCountry(t.id, t.isNational, t.countryCode);
    const useFlag = t.isNational || !!nationalCountry;
    const own = useFlag
      ? countryFlagSrc(nationalCountry)
      : resolveTeamLogo(t.id, t.logoUrl, t.logoStatus);
    const par = useFlag ? null : usableLogoUrl(t.parentLogoUrl, t.parentLogoStatus);
    const logoUrl = own ?? par;
    const logoStatus: LogoStatus | null = own
      ? 'ok'
      : par
        ? (t.parentLogoStatus ?? 'ok')
        : (t.logoStatus ?? (t.logoUrl || t.parentLogoUrl ? 'ok' : 'missing'));
    map.set(t.id, {
      id: t.id,
      slug: t.slug,
      name: t.name,
      shortName: t.shortName,
      code: t.code,
      countryCode: nationalCountry ?? t.countryCode,
      logoUrl,
      logoStatus: logoUrl
        ? logoStatus === 'missing' || logoStatus === 'placeholder'
          ? 'ok'
          : logoStatus
        : logoStatus,
      primaryColor: t.primaryColor ?? t.parentPrimary ?? null,
      secondaryColor: t.secondaryColor ?? t.parentSecondary ?? null,
      isNational: t.isNational,
      nationalCategory: t.nationalCategory,
      ageGroup: t.ageGroup,
    });
  }
  return map;
}

export async function getVenuesMap(
  db: NeonHttpDatabase<typeof schema>,
  venueIds: number[],
): Promise<Map<number, VenueSnapshot>> {
  if (venueIds.length === 0) return new Map();

  const venues = await db
    .select({
      id: schema.venues.id,
      name: schema.venues.name,
      city: schema.venues.city,
    })
    .from(schema.venues)
    .where(inArray(schema.venues.id, venueIds));

  const map = new Map<number, VenueSnapshot>();
  for (const v of venues) map.set(v.id, v);
  return map;
}

/** Convenience wrapper accepting a Set (used by right-rail, homepage). */
export async function hydrateTeams(
  db: NeonHttpDatabase<typeof schema>,
  teamIds: Set<number>,
): Promise<Map<number, TeamSnapshot>> {
  return getTeamsMap(db, [...teamIds]);
}
