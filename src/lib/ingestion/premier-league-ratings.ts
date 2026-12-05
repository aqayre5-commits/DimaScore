import { sql } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { supportsCompetitionXI } from '@/lib/competitions/competition-xi-rounds';
import { PREMIER_LEAGUE_ID } from '@/lib/competitions/premier-league-featured';
import { ALL_ENTRIES } from '@/lib/constants/competitions-mega-menu';
import type { DataProvider } from '@/lib/data/provider';
import type * as schema from '@/lib/db/schema';
import { writeFixturePlayerStats } from './fixture-player-stats';

type DB = NeonHttpDatabase<typeof schema>;

type FixtureRow = {
  id: string | number;
  home_team_id: string | number;
  away_team_id: string | number;
};

const RATINGS_BATCH_LIMIT = 10;
const publishedCompetitions = [
  ...new Set(ALL_ENTRIES.map(({ competitionId }) => competitionId)),
].filter((id) => supportsCompetitionXI(id));

async function findFixturesMissingRatings(
  db: DB,
  includeOtherCompetitions: boolean,
  fixtureIds?: number[],
) {
  const competition = includeOtherCompetitions
    ? sql`(
        f.competition_id = ${PREMIER_LEAGUE_ID}
        OR (
          f.competition_id IN (${sql.join(
            publishedCompetitions.map((id) => sql`${id}`),
            sql`, `,
          )})
          AND EXISTS (
            SELECT 1 FROM league_coverage AS coverage
            INNER JOIN competitions AS c ON c.id = coverage.league_id
            WHERE coverage.league_id = f.competition_id AND coverage.season = f.season_year
              AND coverage.statistics_players = true AND c.type IN ('League', 'Cup')
          )
          AND COALESCE(f.round_number, 0) >= 0
          AND COALESCE(f.round, '') !~* '(qualifying|qualification|preliminary)'
        )
      )`
    : sql`f.competition_id = ${PREMIER_LEAGUE_ID}`;
  const scope = fixtureIds
    ? sql`f.id IN (${sql.join(
        fixtureIds.map((id) => sql`${id}`),
        sql`, `,
      )})`
    : sql`${competition}
        AND ${includeOtherCompetitions ? sql`f.status_code IN ('FT', 'AET', 'PEN')` : sql`f.status_code = 'FT'`}
        AND f.kickoff_at > NOW() - INTERVAL '48 hours'
        AND f.kickoff_at <= NOW()
        AND COALESCE(f.home_score_ft, f.home_score) IS NOT NULL
        AND COALESCE(f.away_score_ft, f.away_score) IS NOT NULL
        AND f.home_team_id <> f.away_team_id`;
  const premierPriority =
    includeOtherCompetitions && !fixtureIds
      ? sql`(f.competition_id = ${PREMIER_LEAGUE_ID}) DESC,`
      : sql``;
  // Match the XI's coverage rule: a valid rating for at least one player on each side.
  const result = await db.execute<FixtureRow>(sql`
    SELECT f.id, f.home_team_id, f.away_team_id
    FROM fixtures f
    WHERE ${scope}
      AND (
        SELECT COUNT(DISTINCT fps.team_id)
        FROM fixture_player_stats fps
        WHERE fps.fixture_id = f.id
          AND fps.team_id IN (f.home_team_id, f.away_team_id)
          AND fps.rating > 0 AND fps.rating <= 10
      ) < 2
    ORDER BY ${premierPriority} f.kickoff_at DESC, f.id
    LIMIT ${RATINGS_BATCH_LIMIT}
  `);

  return result.rows.map((row) => ({
    id: Number(row.id),
    homeTeamId: Number(row.home_team_id),
    awayTeamId: Number(row.away_team_id),
  }));
}

/**
 * Retry ratings independently of detailsSyncedAt. Other fixture details can land before
 * API-Football publishes player ratings, and a one-sided response still needs a retry.
 */
export async function syncMissingCompetitionRatings(
  provider: Pick<DataProvider, 'getFixturePlayers'>,
  db: DB,
  includeOtherCompetitions = true,
) {
  const fixtures = await findFixturesMissingRatings(db, includeOtherCompetitions);
  let playerStats = 0;
  let failed = 0;

  for (const fixture of fixtures) {
    try {
      const players = await provider.getFixturePlayers({ fixture: fixture.id });
      playerStats += await writeFixturePlayerStats(db, fixture.id, players, [
        fixture.homeTeamId,
        fixture.awayTeamId,
      ]);
    } catch (error) {
      failed++;
      console.error(
        'Cron fixture-details rating retry failed:',
        fixture.id,
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }

  // Some feeds have rows but no ratings. Count recovery only after rechecking stored coverage.
  const pending =
    playerStats > 0
      ? await findFixturesMissingRatings(
          db,
          includeOtherCompetitions,
          fixtures.map(({ id }) => id),
        )
      : fixtures;

  return {
    checked: fixtures.length,
    recovered: fixtures.length - pending.length,
    pending: pending.length,
    playerStats,
    failed,
  };
}

export function syncMissingPremierLeagueRatings(
  provider: Pick<DataProvider, 'getFixturePlayers'>,
  db: DB,
) {
  return syncMissingCompetitionRatings(provider, db, false);
}
