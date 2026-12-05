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
const RECENT_RATINGS_SLOTS = 8;
const OLDER_RATINGS_SLOTS = RATINGS_BATCH_LIMIT - RECENT_RATINGS_SLOTS;
const publishedCompetitions = [
  ...new Set(ALL_ENTRIES.map(({ competitionId }) => competitionId)),
].filter((id) => supportsCompetitionXI(id));

// A fixture counts toward the XI only when players on both teams have valid ratings.
const lacksTeamRatings = sql`(
  SELECT COUNT(DISTINCT fps.team_id)
  FROM fixture_player_stats fps
  WHERE fps.fixture_id = f.id
    AND fps.team_id IN (f.home_team_id, f.away_team_id)
    AND fps.rating > 0 AND fps.rating <= 10
) < 2`;

async function claimFixturesMissingRatings(db: DB, includeOtherCompetitions: boolean) {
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
  const finished = includeOtherCompetitions
    ? sql`f.status_code IN ('FT', 'AET', 'PEN')`
    : sql`f.status_code = 'FT'`;
  // Reserve room for late provider data. Within each age group, try untouched matches first
  // and rotate through the rest. Either group can use the other's unused slots.
  const result = await db.execute<FixtureRow>(sql`
    WITH eligible AS (
      SELECT f.id, f.home_team_id, f.away_team_id, f.kickoff_at, retry.attempted_at,
        f.kickoff_at > NOW() - INTERVAL '48 hours' AS recent
      FROM fixtures f
      LEFT JOIN fixture_rating_retries retry ON retry.fixture_id = f.id
      WHERE ${competition}
        AND ${finished}
        AND f.kickoff_at > NOW() - INTERVAL '14 days'
        AND f.kickoff_at <= NOW()
        AND COALESCE(f.home_score_ft, f.home_score) IS NOT NULL
        AND COALESCE(f.away_score_ft, f.away_score) IS NOT NULL
        AND f.home_team_id <> f.away_team_id
        AND (
          retry.attempted_at IS NULL OR retry.attempted_at <= NOW() - CASE
            WHEN f.kickoff_at > NOW() - INTERVAL '12 hours' THEN INTERVAL '30 minutes'
            WHEN f.kickoff_at > NOW() - INTERVAL '48 hours' THEN INTERVAL '2 hours'
            ELSE INTERVAL '24 hours'
          END
        )
        AND ${lacksTeamRatings}
    ), ranked AS (
      SELECT *, ROW_NUMBER() OVER (
        PARTITION BY recent ORDER BY attempted_at NULLS FIRST, kickoff_at DESC, id
      ) AS rank
      FROM eligible
    ), picked AS (
      SELECT *, rank <= CASE WHEN recent THEN ${RECENT_RATINGS_SLOTS}::bigint
        ELSE ${OLDER_RATINGS_SLOTS}::bigint END AS reserved
      FROM ranked
      ORDER BY reserved DESC, recent DESC, rank
      LIMIT ${RATINGS_BATCH_LIMIT}
    ), claimed AS (
      INSERT INTO fixture_rating_retries (fixture_id, attempted_at)
      SELECT id, NOW() FROM picked WHERE true ORDER BY id
      ON CONFLICT (fixture_id) DO UPDATE SET attempted_at = EXCLUDED.attempted_at
      WHERE fixture_rating_retries.attempted_at <= NOW() - INTERVAL '15 minutes'
      RETURNING fixture_id
    )
    SELECT picked.id, picked.home_team_id, picked.away_team_id
    FROM picked JOIN claimed ON claimed.fixture_id = picked.id
    ORDER BY picked.reserved DESC, picked.recent DESC, picked.rank
  `);

  return result.rows.map((row) => ({
    id: Number(row.id),
    homeTeamId: Number(row.home_team_id),
    awayTeamId: Number(row.away_team_id),
  }));
}

async function countStillMissing(db: DB, fixtureIds: number[]): Promise<number> {
  const result = await db.execute<{ id: string | number }>(sql`
    SELECT f.id FROM fixtures f
    WHERE f.id IN (${sql.join(
      fixtureIds.map((id) => sql`${id}`),
      sql`, `,
    )})
      AND ${lacksTeamRatings}
  `);
  return result.rows.length;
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
  const fixtures = await claimFixturesMissingRatings(db, includeOtherCompetitions);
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
      ? await countStillMissing(
          db,
          fixtures.map(({ id }) => id),
        )
      : fixtures.length;

  return {
    checked: fixtures.length,
    recovered: fixtures.length - pending,
    pending,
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
