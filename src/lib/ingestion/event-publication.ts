import { eq, sql } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { fixtures } from '@/lib/db/schema';
import type * as schema from '@/lib/db/schema';
import { isLive } from '@/lib/match-status';
import { eventKind, isShootout } from '@/lib/match/match-view';

type DB = NeonHttpDatabase<typeof schema>;

export function readEventScope(db: DB, fixtureId: number) {
  const requestedAt = new Date();
  return db
    .select({
      id: fixtures.id,
      scoreRevision: fixtures.scoreRevision,
      statusCode: fixtures.statusCode,
      homeTeamId: fixtures.homeTeamId,
      awayTeamId: fixtures.awayTeamId,
      homeScore: fixtures.homeScore,
      awayScore: fixtures.awayScore,
    })
    .from(fixtures)
    .where(eq(fixtures.id, fixtureId))
    .then(([row]) => row && { ...row, requestedAt });
}

type EventScope = Awaited<ReturnType<typeof readEventScope>>;
type EventRow = Omit<typeof schema.fixtureEvents.$inferInsert, 'id' | 'fixtureId'>;

export function matchesEventScore(rows: EventRow[], scope: NonNullable<EventScope>) {
  if (
    !isLive(scope.statusCode) &&
    (!scope.scoreRevision || !['FT', 'AET', 'PEN'].includes(scope.statusCode))
  )
    return rows.length > 0;
  let home = 0;
  let away = 0;
  for (const row of rows) {
    const kind = eventKind({ type: row.type, detail: row.detail ?? null });
    if (isShootout({ comments: row.comments ?? null })) continue;
    if (kind !== 'goal' && kind !== 'penaltyGoal' && kind !== 'ownGoal') continue;
    if (row.teamId === scope.homeTeamId && row.teamId != null) home++;
    else if (row.teamId === scope.awayTeamId && row.teamId != null) away++;
    else return false;
  }
  return home === scope.homeScore && away === scope.awayScore;
}

export async function publishEvents(db: DB, scope: EventScope, input: EventRow[]) {
  const rows = [...new Map(input.map((row) => [JSON.stringify(row), row])).values()];
  if (!scope || !matchesEventScore(rows, scope)) return { accepted: false, count: 0 };
  const json = JSON.stringify(rows);
  // Lock and version-check the parent, replace this fixture's events, and publish the matching
  // watermark in one Postgres statement. A failed insert leaves the previous snapshot intact.
  const result = await db.execute(sql`
    WITH touched AS (
      UPDATE fixtures SET events_revision = ${scope.scoreRevision},
        events_observed_at = ${scope.requestedAt.toISOString()}::timestamptz
      WHERE id = ${scope.id} AND score_revision = ${scope.scoreRevision}
        AND (events_observed_at IS NULL OR events_observed_at <= ${scope.requestedAt.toISOString()}::timestamptz)
      RETURNING id
    ), removed AS (
      DELETE FROM fixture_events WHERE fixture_id IN (SELECT id FROM touched)
        AND (${rows.length} > 0 OR type = 'Goal')
      RETURNING id
    ), written AS (
      INSERT INTO fixture_events
        (fixture_id, team_id, player_id, player_name, assist_player_id, assist_name,
         minute, extra_minute, type, detail, comments)
      SELECT touched.id, e."teamId", e."playerId", e."playerName", e."assistPlayerId",
        e."assistName", e.minute, e."extraMinute", e.type, e.detail, e.comments
      FROM touched CROSS JOIN ROWS FROM (jsonb_to_recordset(${json}::jsonb) AS ("teamId" bigint, "playerId" bigint, "playerName" text, "assistPlayerId" bigint,
          "assistName" text, minute integer, "extraMinute" integer, type text, detail text, comments text))
        WITH ORDINALITY AS e
      ORDER BY e.ordinality
      RETURNING id
    )
    SELECT (SELECT count(*) FROM touched)::int AS accepted,
           (SELECT count(*) FROM written)::int AS count
  `);
  const row = result.rows[0] as { accepted: number; count: number };
  return { accepted: row.accepted === 1, count: row.count };
}
