/**
 * Top matches: the reads. SELECT only, on existing tables (fixtures, teams, competitions,
 * standings); no write, schema or poller change. `db` is passed in so the cached wrappers in
 * cached.ts and the tests decide what it is.
 */
import { and, asc, eq, gt, inArray, lt } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import type { SQL } from 'drizzle-orm';
import * as schema from '@/lib/db/schema';
import type { FixtureWithTeams } from '@/lib/db/queries';
import { hydrateTeams, type TeamSnapshot } from '@/lib/db/queries-hydrate';
import { isHomeDisplayableFixture } from '@/lib/home/displayable';
import type { HomeCompetition, HomeFixture } from '@/lib/home/model';
import { resolveCompetitionLogo } from '@/lib/constants/competition-logos';
import {
  indexStandings,
  isScorable,
  scoreFixture,
  type ScoreContext,
  type ScoreInput,
  type ScoreTeam,
  type Scored,
  type StandingRowLike,
  type TeamStanding,
} from './score';

type Db = NeonHttpDatabase<typeof schema>;

/** A fixture with its teams, plus the editor pin. */
export type PoolFixture = HomeFixture & { isFeatured: boolean };

/** The card fields only (no pin, season or minute), as the match cards expect. */
export function toCardFixture(
  f: PoolFixture,
): FixtureWithTeams & Pick<HomeFixture, 'competitionId'> {
  return {
    id: f.id,
    competitionId: f.competitionId,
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
    homeTeam: f.homeTeam,
    awayTeam: f.awayTeam,
    venue: f.venue,
  };
}

export const POOL_HOURS = 24 * 7;

const asScoreTeam = (t: TeamSnapshot): ScoreTeam => ({
  id: t.id,
  countryCode: t.countryCode,
  isNational: t.isNational,
  nameEn: t.name?.en ?? Object.values(t.name ?? {})[0] ?? '',
});

export function toScoreInput(
  f: {
    id: number;
    competitionId: number;
    seasonYear: number;
    round: string | null;
    kickoffAt: Date | string;
    statusCode: string;
    homeTeam: TeamSnapshot | null;
    awayTeam: TeamSnapshot | null;
    isFeatured?: boolean;
  },
  competitionType: string | null,
): ScoreInput | null {
  if (!f.homeTeam || !f.awayTeam) return null;
  return {
    id: f.id,
    competitionId: f.competitionId,
    competitionType,
    seasonYear: f.seasonYear,
    round: f.round,
    kickoffAt: f.kickoffAt instanceof Date ? f.kickoffAt : new Date(f.kickoffAt),
    statusCode: f.statusCode,
    home: asScoreTeam(f.homeTeam),
    away: asScoreTeam(f.awayTeam),
    isFeatured: f.isFeatured,
  };
}

const COLUMNS = {
  id: schema.fixtures.id,
  competitionId: schema.fixtures.competitionId,
  seasonYear: schema.fixtures.seasonYear,
  round: schema.fixtures.round,
  roundNumber: schema.fixtures.roundNumber,
  kickoffAt: schema.fixtures.kickoffAt,
  statusCode: schema.fixtures.statusCode,
  minute: schema.fixtures.minute,
  homeTeamId: schema.fixtures.homeTeamId,
  awayTeamId: schema.fixtures.awayTeamId,
  homeScore: schema.fixtures.homeScore,
  awayScore: schema.fixtures.awayScore,
  homeScoreHt: schema.fixtures.homeScoreHt,
  awayScoreHt: schema.fixtures.awayScoreHt,
  homeScorePen: schema.fixtures.homeScorePen,
  awayScorePen: schema.fixtures.awayScorePen,
  isFeatured: schema.fixtures.isFeatured,
};

/** Fixtures with both teams and their competitions, for any `where`. */
export async function loadFixtures(
  db: Db,
  where: SQL | undefined,
  limit = 2000,
): Promise<{ fixtures: PoolFixture[]; competitions: HomeCompetition[] }> {
  const rows = await db
    .select(COLUMNS)
    .from(schema.fixtures)
    .where(where)
    .orderBy(asc(schema.fixtures.kickoffAt), asc(schema.fixtures.id))
    .limit(limit);
  if (rows.length === 0) return { fixtures: [], competitions: [] };

  const teamIds = new Set<number>();
  const compIds = new Set<number>();
  for (const r of rows) {
    if (r.homeTeamId != null) teamIds.add(r.homeTeamId);
    if (r.awayTeamId != null) teamIds.add(r.awayTeamId);
    if (r.competitionId != null) compIds.add(r.competitionId);
  }
  const [teams, comps] = await Promise.all([
    hydrateTeams(db, teamIds),
    db
      .select({
        id: schema.competitions.id,
        slug: schema.competitions.slug,
        name: schema.competitions.name,
        type: schema.competitions.type,
        countryCode: schema.competitions.countryCode,
        logoUrl: schema.competitions.logoUrl,
        displayPriority: schema.competitions.displayPriority,
      })
      .from(schema.competitions)
      .where(inArray(schema.competitions.id, [...compIds])),
  ]);

  const fixtures: PoolFixture[] = [];
  for (const r of rows) {
    if (r.competitionId == null) continue;
    const homeTeam = r.homeTeamId != null ? (teams.get(r.homeTeamId) ?? null) : null;
    const awayTeam = r.awayTeamId != null ? (teams.get(r.awayTeamId) ?? null) : null;
    if (!isHomeDisplayableFixture({ homeTeam, awayTeam })) continue;
    fixtures.push({
      ...r,
      competitionId: r.competitionId,
      isFeatured: r.isFeatured === true,
      venueId: null,
      venue: null,
      homeTeam,
      awayTeam,
    });
  }
  const competitions: HomeCompetition[] = comps.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name as Record<string, string>,
    type: c.type,
    countryCode: c.countryCode,
    logoUrl: resolveCompetitionLogo(c.id, c.logoUrl),
    displayPriority: c.displayPriority ?? 100,
  }));
  return { fixtures, competitions };
}

/** Upcoming (`NS`) fixtures kicking off in (now, now + 7 days]. */
export function poolWhere(now: Date): SQL | undefined {
  return and(
    eq(schema.fixtures.statusCode, 'NS'),
    gt(schema.fixtures.kickoffAt, now),
    lt(schema.fixtures.kickoffAt, new Date(now.getTime() + POOL_HOURS * 3_600_000)),
  );
}

/** Standings of the leagues in `fixtures`: `${competitionId}:${seasonYear}` → team → standing. */
export async function loadStandingsFor(
  db: Db,
  fixtures: readonly { competitionId: number; seasonYear: number }[],
  leagueIds: ReadonlySet<number>,
): Promise<Map<string, Map<number, TeamStanding>>> {
  const pairs = new Set<string>();
  for (const f of fixtures)
    if (leagueIds.has(f.competitionId)) pairs.add(`${f.competitionId}:${f.seasonYear}`);
  const out = new Map<string, Map<number, TeamStanding>>();
  if (pairs.size === 0) return out;
  const comps = [...new Set([...pairs].map((p) => Number(p.split(':')[0])))];
  const seasons = [...new Set([...pairs].map((p) => Number(p.split(':')[1])))];
  const rows = await db
    .select({
      competitionId: schema.standings.competitionId,
      seasonYear: schema.standings.seasonYear,
      groupLabel: schema.standings.groupLabel,
      teamId: schema.standings.teamId,
      rank: schema.standings.rank,
      points: schema.standings.points,
      played: schema.standings.played,
      description: schema.standings.description,
    })
    .from(schema.standings)
    .where(
      and(
        inArray(schema.standings.competitionId, comps),
        inArray(schema.standings.seasonYear, seasons),
      ),
    );
  const byKey = new Map<string, StandingRowLike[]>();
  for (const r of rows) {
    if (r.competitionId == null || !pairs.has(`${r.competitionId}:${r.seasonYear}`)) continue;
    // Same clean-up as getStandings: drop the aggregate and "ranking" pseudo-groups.
    const group = r.groupLabel.trim().replace(/^Group Stage\s*-\s*/i, '');
    const g = group.toLowerCase();
    if (g.includes('ranking') || g === 'group stage') continue;
    const key = `${r.competitionId}:${r.seasonYear}`;
    const list = byKey.get(key) ?? [];
    if (list.some((x) => x.groupLabel === group && x.teamId === r.teamId)) continue;
    list.push({ ...r, groupLabel: group });
    byKey.set(key, list);
  }
  for (const [key, list] of byKey) out.set(key, indexStandings(list));
  return out;
}

/** Score every scorable fixture of `fixtures` (standings are read for the leagues among them). */
export async function scoreFixtures(
  db: Db,
  fixtures: readonly PoolFixture[],
  competitions: readonly HomeCompetition[],
  now: Date,
  lions: ReadonlyMap<number, number>,
): Promise<Scored[]> {
  const types = new Map(competitions.map((c) => [c.id, c.type]));
  const leagueIds = new Set(competitions.filter((c) => c.type === 'League').map((c) => c.id));
  const standings = await loadStandingsFor(db, fixtures, leagueIds);
  const ctx: ScoreContext = { now, standings, lions };
  const out: Scored[] = [];
  for (const f of fixtures) {
    const input = toScoreInput(f, types.get(f.competitionId) ?? null);
    if (!input || !isScorable(input, now)) continue;
    out.push(scoreFixture(input, ctx));
  }
  return out;
}

/** A competition page's own fixtures, scored (the hero and anything not upcoming are left out). */
export function scoreCompetitionFixtures(opts: {
  fixtures: readonly {
    id: number;
    round: string | null;
    kickoffAt: Date | string;
    statusCode: string;
    homeTeam: TeamSnapshot | null;
    awayTeam: TeamSnapshot | null;
  }[];
  competition: { id: number; type: string | null };
  seasonYear: number;
  standings: ReadonlyArray<StandingRowLike>;
  now: Date;
  lions: ReadonlyMap<number, number>;
  excludeId: number | null;
  days: number;
}): Scored[] {
  const { competition, seasonYear, now } = opts;
  const ctx: ScoreContext = {
    now,
    standings: new Map([[`${competition.id}:${seasonYear}`, indexStandings(opts.standings)]]),
    lions: opts.lions,
  };
  const until = now.getTime() + opts.days * 86_400_000;
  const out: Scored[] = [];
  for (const f of opts.fixtures) {
    if (f.id === opts.excludeId) continue;
    const input = toScoreInput(
      { ...f, competitionId: competition.id, seasonYear },
      competition.type,
    );
    if (!input || !isScorable(input, now) || input.kickoffAt.getTime() > until) continue;
    out.push(scoreFixture(input, ctx));
  }
  return out;
}
