import { sql } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { supportsCompetitionXI } from '@/lib/competitions/competition-xi-rounds';
import { PREMIER_LEAGUE_ID } from '@/lib/competitions/premier-league-featured';
import { ALL_ENTRIES } from '@/lib/constants/competitions-mega-menu';
import type { DataProvider } from '@/lib/data/provider';
import type { NormalizedFixturePlayer } from '@/lib/data/types';
import type * as schema from '@/lib/db/schema';
import { normalizeFixturePlayerRating, writeFixturePlayerStats } from './fixture-player-stats';

type DB = NeonHttpDatabase<typeof schema>;
type RatingsProvider = Pick<DataProvider, 'getFixturesWithDetails' | 'getFixturePlayers'>;

type FixtureRow = {
  id: string | number;
  home_team_id: string | number;
  away_team_id: string | number;
  claimed_at: string;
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
      RETURNING fixture_id, attempted_at
    )
    SELECT picked.id, picked.home_team_id, picked.away_team_id,
      claimed.attempted_at::text AS claimed_at
    FROM picked JOIN claimed ON claimed.fixture_id = picked.id
    ORDER BY picked.reserved DESC, picked.recent DESC, picked.rank
  `);

  return result.rows.map((row) => ({
    id: Number(row.id),
    homeTeamId: Number(row.home_team_id),
    awayTeamId: Number(row.away_team_id),
    claimedAt: row.claimed_at,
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
  provider: RatingsProvider,
  db: DB,
  includeOtherCompetitions = true,
) {
  const fixtures = await claimFixturesMissingRatings(db, includeOtherCompetitions);
  const fixtureIds = fixtures.map(({ id }) => id);
  if (fixtures.length === 0) {
    return { checked: 0, recovered: 0, pending: 0, playerStats: 0, failed: 0 };
  }

  // The provider returns player statistics for every fixture in a single IDs request.
  // If it is throttled, stop this run instead of making one more request per fixture.
  const detailed = await provider
    .getFixturesWithDetails({ ids: fixtureIds })
    .catch(async (error) => {
      // The batch never reached the write path. Release only this invocation's claims so
      // the next scheduled run can try again, including older fixtures on a daily cooldown.
      const claims = sql.join(
        fixtures.map(({ id, claimedAt }) => sql`(${id}::bigint, ${claimedAt}::timestamptz)`),
        sql`, `,
      );
      await db
        .execute(
          sql`
      DELETE FROM fixture_rating_retries AS retry
      USING (VALUES ${claims}) AS claim(fixture_id, attempted_at)
      WHERE retry.fixture_id = claim.fixture_id AND retry.attempted_at = claim.attempted_at
    `,
        )
        .catch(() => console.error('Cron fixture-ratings could not release batch claims'));
      throw error;
    });
  const playersByFixture = new Map(detailed.map(({ id, players }) => [id, players]));
  let playerStats = 0;
  let failed = 0;
  let usedIndividualRequest = false;

  for (const { id, homeTeamId, awayTeamId } of fixtures) {
    const teams = [homeTeamId, awayTeamId];
    const players = playersByFixture.get(id) ?? [];
    let individualPlayers: NormalizedFixturePlayer[] = [];
    if (!usedIndividualRequest && !teams.every((teamId) => hasProviderRatings(players, teamId))) {
      // Some batch responses omit player data that the dedicated endpoint already has.
      // Allow one fallback per run so a partial provider response cannot cause a burst.
      usedIndividualRequest = true;
      try {
        individualPlayers = await provider.getFixturePlayers({ fixture: id });
      } catch (error) {
        failed++;
        console.error(
          'Cron fixture-ratings individual request failed:',
          id,
          error instanceof Error ? error.message : 'Unknown error',
        );
      }
    }
    try {
      playerStats += await writeFixturePlayerStats(
        db,
        id,
        [...players, ...individualPlayers],
        teams,
      );
    } catch (error) {
      failed++;
      console.error(
        'Cron fixture-ratings write failed:',
        id,
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }

  // Some feeds have rows but no ratings. Count recovery only after rechecking stored coverage.
  const pending = playerStats > 0 ? await countStillMissing(db, fixtureIds) : fixtures.length;

  return {
    checked: fixtures.length,
    recovered: fixtures.length - pending,
    pending,
    playerStats,
    failed,
  };
}

function hasProviderRatings(players: NormalizedFixturePlayer[], teamId: number) {
  return players.some(
    (team) =>
      team.team.id === teamId &&
      team.players.some((player) => normalizeFixturePlayerRating(player.statistics?.[0]?.rating)),
  );
}

export function syncMissingPremierLeagueRatings(provider: RatingsProvider, db: DB) {
  return syncMissingCompetitionRatings(provider, db, false);
}
