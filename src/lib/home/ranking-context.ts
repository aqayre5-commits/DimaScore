import { and, eq, or, sql } from 'drizzle-orm';
import { cacheLife } from 'next/cache';
import { getCompetitionFormat } from '@/lib/competitions/formats';
import { normalizeTieRound, tieKey } from '@/lib/competitions/tie';
import { db } from '@/lib/db/client';
import { fixtures as fixtureTable } from '@/lib/db/schema';
import type { HomeFixture } from './model';
import type { HomeRankingContext } from './ranking';

const TABLE_REFRESH_MS = 30_000;
const REGULAR_ROUND = '^(regular season|league|matchweek)([[:space:]]*-?[[:space:]]*[0-9]+)?$';
const isRegularRound = (round: string | null) =>
  /^(regular season|league|matchweek)(\s*-?\s*\d+)?$/i.test(round?.trim() ?? '');
const FINISHED = ['FT', 'AET', 'PEN'];

interface Edition {
  competitionId: number;
  seasonYear: number;
}

interface LeagueStanding {
  teamId: number;
  rank: number;
  played: number;
  points: number;
}

interface LeagueTable {
  gamesPerTeam: number;
  standings: Map<number, LeagueStanding>;
}

interface TableEvidence {
  competition_id: string | number;
  season_year: number;
  group_label: string;
  team_id: string | number | null;
  rank: number;
  points: number;
  played: number;
  won: number | null;
  drawn: number | null;
  lost: number | null;
  goals_for: number | null;
  goals_against: number | null;
  scheduled: number | null;
  completed: number | null;
  completed_wins: number | null;
  completed_draws: number | null;
  completed_losses: number | null;
  completed_goals_for: number | null;
  completed_goals_against: number | null;
  directed_pairs: number | null;
  regular_schedule: boolean | null;
  scheduled_teams: number | null;
}

const editionKey = (f: Edition) => `${f.competitionId}:${f.seasonYear}`;

/** A small evidence row per team. Schedule and standings checks share one DB snapshot. */
async function readTableEvidence(editions: Edition[], observedSlot: number) {
  'use cache';
  cacheLife({ stale: 0, revalidate: 60, expire: 120 });
  const requested = sql.join(
    editions.map(({ competitionId, seasonYear }) => sql`(${competitionId}, ${seasonYear})`),
    sql`, `,
  );
  const result = await db.execute(sql`
    WITH schedule AS (
      SELECT competition_id, season_year, home_team_id, away_team_id, round,
             home_score, away_score,
             status_code IN ('FT', 'AET', 'PEN', 'AWD', 'WO')
               AND home_score IS NOT NULL AND away_score IS NOT NULL
               AND kickoff_at < ${new Date(observedSlot + TABLE_REFRESH_MS).toISOString()}::timestamptz
               AS finished
      FROM fixtures
      WHERE (competition_id, season_year) IN (${requested})
    ), pairs AS (
      SELECT competition_id, season_year, home_team_id, away_team_id, COUNT(*) AS entries,
             bool_and(COALESCE(trim(round) ~* ${REGULAR_ROUND}, false)) AS is_regular
      FROM schedule
      GROUP BY competition_id, season_year, home_team_id, away_team_id
    ), formats AS (
      SELECT competition_id, season_year, COUNT(*)::int AS directed_pairs,
             bool_and(is_regular AND entries = 1 AND home_team_id IS NOT NULL
                      AND away_team_id IS NOT NULL AND home_team_id <> away_team_id) AS regular_schedule
      FROM pairs
      GROUP BY competition_id, season_year
    ), team_matches AS (
      SELECT competition_id, season_year, team.id AS team_id, finished, team.goals, team.conceded
      FROM schedule
      CROSS JOIN LATERAL (VALUES
        (home_team_id, home_score, away_score), (away_team_id, away_score, home_score)
      ) AS team(id, goals, conceded)
    ), team_counts AS (
      SELECT competition_id, season_year, team_id, COUNT(*)::int AS scheduled,
             COUNT(*) FILTER (WHERE finished)::int AS completed,
             COUNT(*) FILTER (WHERE finished AND goals > conceded)::int AS completed_wins,
             COUNT(*) FILTER (WHERE finished AND goals = conceded)::int AS completed_draws,
             COUNT(*) FILTER (WHERE finished AND goals < conceded)::int AS completed_losses,
             COALESCE(SUM(goals) FILTER (WHERE finished), 0)::int AS completed_goals_for,
             COALESCE(SUM(conceded) FILTER (WHERE finished), 0)::int AS completed_goals_against,
             COUNT(*) OVER (PARTITION BY competition_id, season_year)::int AS scheduled_teams
      FROM team_matches
      GROUP BY competition_id, season_year, team_id
    )
    SELECT s.competition_id, s.season_year, s.group_label, s.team_id, s.rank, s.points, s.played,
           s.won, s.drawn, s.lost, s.goals_for, s.goals_against,
           t.scheduled, t.completed, t.completed_wins, t.completed_draws, t.completed_losses,
           t.completed_goals_for, t.completed_goals_against, t.scheduled_teams,
           f.directed_pairs, f.regular_schedule
    FROM standings s
    JOIN formats f USING (competition_id, season_year)
    LEFT JOIN team_counts t USING (competition_id, season_year, team_id)
    WHERE (s.competition_id, s.season_year) IN (${requested})
  `);
  return result.rows as unknown as TableEvidence[];
}

/** Use provider ranks only when the whole single-table schedule and official results agree. */
function verifyLeagueTable(rows: TableEvidence[]): LeagueTable | null {
  const teams = rows.length;
  const gamesPerTeam = 2 * (teams - 1);
  const standings = new Map<number, LeagueStanding>();
  const ranks = new Set<number>();
  if (teams < 2) return null;

  for (const row of rows) {
    const teamId = Number(row.team_id);
    if (
      row.group_label !== rows[0].group_label ||
      !row.regular_schedule ||
      row.scheduled_teams !== teams ||
      row.directed_pairs !== teams * (teams - 1) ||
      row.scheduled !== gamesPerTeam ||
      row.played !== row.completed ||
      row.won == null ||
      row.drawn == null ||
      row.lost == null ||
      row.won !== row.completed_wins ||
      row.drawn !== row.completed_draws ||
      row.lost !== row.completed_losses ||
      row.goals_for !== row.completed_goals_for ||
      row.goals_against !== row.completed_goals_against ||
      !Number.isInteger(teamId) ||
      teamId <= 0 ||
      standings.has(teamId) ||
      !Number.isInteger(row.rank) ||
      row.rank < 1 ||
      row.rank > teams ||
      ranks.has(row.rank) ||
      !Number.isInteger(row.points) ||
      row.points > 3 * row.won + row.drawn
    ) {
      return null;
    }
    ranks.add(row.rank);
    standings.set(teamId, { teamId, rank: row.rank, played: row.played, points: row.points });
  }
  return { gamesPerTeam, standings };
}

function canClinchTitle(table: LeagueTable, team: LeagueStanding, opponent: LeagueStanding) {
  const rivals = [...table.standings.values()].filter((row) => row.teamId !== team.teamId);
  const ceiling = (row: LeagueStanding) => row.points + 3 * (table.gamesPerTeam - row.played);
  // A team already beyond every rival's ceiling has nothing left to clinch in this fixture.
  if (rivals.every((row) => team.points > ceiling(row))) return false;
  return [3, 1].some((earned) =>
    rivals.every((row) => {
      const rivalCeiling =
        row.teamId === opponent.teamId ? ceiling(row) - 3 + (earned === 1 ? 1 : 0) : ceiling(row);
      // Strictly greater is sufficient irrespective of the competition's tie-breakers.
      return team.points + earned > rivalCeiling;
    }),
  );
}

async function loadTableContexts(fixtures: readonly HomeFixture[], now: number) {
  const candidates = fixtures.filter(
    (fixture) =>
      fixture.statusCode === 'NS' &&
      new Date(fixture.kickoffAt).getTime() > now &&
      isRegularRound(fixture.round) &&
      getCompetitionFormat(fixture.competitionId, fixture.seasonYear)?.kind === 'league',
  );
  const editions = [
    ...new Map(
      candidates.map((fixture) => [
        editionKey(fixture),
        {
          competitionId: fixture.competitionId,
          seasonYear: fixture.seasonYear,
        },
      ]),
    ).values(),
  ].sort((a, b) => a.competitionId - b.competitionId || a.seasonYear - b.seasonYear);
  const contexts = new Map<number, HomeRankingContext>();
  if (!editions.length) return contexts;

  const observedSlot = Math.floor(now / TABLE_REFRESH_MS) * TABLE_REFRESH_MS;
  const evidence = await readTableEvidence(editions, observedSlot);
  const rowsByEdition = new Map<string, TableEvidence[]>();
  for (const row of evidence) {
    const key = editionKey({
      competitionId: Number(row.competition_id),
      seasonYear: row.season_year,
    });
    const rows = rowsByEdition.get(key) ?? [];
    rows.push(row);
    rowsByEdition.set(key, rows);
  }
  const tables = new Map([...rowsByEdition].map(([key, rows]) => [key, verifyLeagueTable(rows)]));

  for (const fixture of candidates) {
    const table = tables.get(editionKey(fixture));
    if (!table || fixture.homeTeamId == null || fixture.awayTeamId == null) continue;
    const home = table.standings.get(fixture.homeTeamId);
    const away = table.standings.get(fixture.awayTeamId);
    if (!home || !away || home.played >= table.gamesPerTeam || away.played >= table.gamesPerTeam)
      continue;
    const verifiedStakes =
      canClinchTitle(table, home, away) || canClinchTitle(table, away, home) ? 'clinch' : undefined;
    contexts.set(fixture.id, {
      table: {
        gamesPerTeam: table.gamesPerTeam,
        home: { rank: home.rank, played: home.played },
        away: { rank: away.rank, played: away.played },
      },
      verifiedStakes,
    });
  }
  return contexts;
}

type TieCandidate = HomeFixture & { homeTeamId: number; awayTeamId: number };

function isTwoLeggedCandidate(fixture: HomeFixture): fixture is TieCandidate {
  if (!fixture.round || fixture.homeTeamId == null || fixture.awayTeamId == null) return false;
  const format = getCompetitionFormat(fixture.competitionId, fixture.seasonYear);
  const round = normalizeTieRound(fixture.round);
  return (
    !!format?.allRoundsTwoLegged ||
    !!format?.twoLeggedRounds?.some((label) => normalizeTieRound(label) === round)
  );
}

async function loadLegContexts(fixtures: readonly HomeFixture[], now: number) {
  const candidates = fixtures.filter(isTwoLeggedCandidate);
  const contexts = new Map<number, HomeRankingContext>();
  if (!candidates.length) return contexts;

  const ties = [...new Map(candidates.map((fixture) => [tieKey(fixture), fixture])).values()];
  const tiedFixtures = await db
    .select({
      id: fixtureTable.id,
      competitionId: fixtureTable.competitionId,
      seasonYear: fixtureTable.seasonYear,
      round: fixtureTable.round,
      homeTeamId: fixtureTable.homeTeamId,
      awayTeamId: fixtureTable.awayTeamId,
      kickoffAt: fixtureTable.kickoffAt,
      statusCode: fixtureTable.statusCode,
      homeScore: fixtureTable.homeScore,
      awayScore: fixtureTable.awayScore,
    })
    .from(fixtureTable)
    .where(
      or(
        ...ties.map((fixture) =>
          and(
            eq(fixtureTable.competitionId, fixture.competitionId),
            eq(fixtureTable.seasonYear, fixture.seasonYear),
            sql`lower(trim(${fixtureTable.round})) = ${normalizeTieRound(fixture.round)}`,
            or(
              and(
                eq(fixtureTable.homeTeamId, fixture.homeTeamId),
                eq(fixtureTable.awayTeamId, fixture.awayTeamId),
              ),
              and(
                eq(fixtureTable.homeTeamId, fixture.awayTeamId),
                eq(fixtureTable.awayTeamId, fixture.homeTeamId),
              ),
            ),
          ),
        ),
      ),
    );

  const byTie = new Map<string, typeof tiedFixtures>();
  for (const fixture of tiedFixtures) {
    const { competitionId, homeTeamId, awayTeamId } = fixture;
    if (competitionId == null || homeTeamId == null || awayTeamId == null) continue;
    const key = tieKey({ ...fixture, competitionId, homeTeamId, awayTeamId });
    const found = byTie.get(key) ?? [];
    found.push(fixture);
    byTie.set(key, found);
  }

  for (const fixture of candidates) {
    const rows = byTie.get(tieKey(fixture));
    if (
      rows?.length !== 2 ||
      rows.some(({ statusCode }) => ['TBD', 'CANC', 'ABD'].includes(statusCode))
    )
      continue;
    const [first, second] = rows.sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
    if (
      first.homeTeamId !== second.awayTeamId ||
      first.awayTeamId !== second.homeTeamId ||
      first.kickoffAt.getTime() === second.kickoffAt.getTime()
    )
      continue;
    if (first.id === fixture.id) {
      contexts.set(fixture.id, { leg: 1 });
    } else if (second.id === fixture.id) {
      const aggregateGoalDifference =
        first.kickoffAt.getTime() < now &&
        FINISHED.includes(first.statusCode) &&
        first.homeScore != null &&
        first.awayScore != null
          ? Math.abs(first.homeScore - first.awayScore)
          : undefined;
      contexts.set(fixture.id, { leg: 2, aggregateGoalDifference });
    }
  }
  return contexts;
}

export async function loadHomeRankingContexts(fixtures: readonly HomeFixture[], now: number) {
  const [tables, legs] = await Promise.all([
    loadTableContexts(fixtures, now),
    loadLegContexts(fixtures, now),
  ]);
  return new Map([...tables, ...legs]);
}
