import { createHash } from 'node:crypto';
import { inArray, or, and, gte, sql, asc } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import * as schema from '@/lib/db/schema';
import {
  LIVE_CODES_ARRAY,
  FINISHED_CODES_ARRAY,
  INTERRUPTED_CODES_ARRAY,
  isAtEndOfPlay,
} from '@/lib/match-status';
import type { LiveFixturePatch } from '@/lib/realtime/live-types';
import { BUILD_ID } from '@/lib/constants/build';

// Live data. A short shared (CDN) cache collapses concurrent DB reads at scale, while the
// browser revalidates each poll (max-age=0) so it never serves stale and gets a cheap 304
// when nothing changed. Polled by the client (useLiveFixtures).
export async function GET(request: Request) {
  // Currently-live fixtures, plus ones finished in the last 4h so a client that
  // was watching sees the final score + live→FT transition before they age out.
  const rows = await db
    .select({
      id: schema.fixtures.id,
      competitionId: schema.fixtures.competitionId,
      seasonYear: schema.fixtures.seasonYear,
      round: schema.fixtures.round,
      liveRevision: schema.fixtures.liveRevision,
      scoreRevision: schema.fixtures.scoreRevision,
      eventsRevision: schema.fixtures.eventsRevision,
      updatedAt: schema.fixtures.updatedAt,
      standingHomePlayed: schema.fixtures.standingHomePlayed,
      standingAwayPlayed: schema.fixtures.standingAwayPlayed,
      homeTeamId: schema.fixtures.homeTeamId,
      awayTeamId: schema.fixtures.awayTeamId,
      statusCode: schema.fixtures.statusCode,
      minute: schema.fixtures.minute,
      extraMinute: schema.fixtures.extraMinute,
      homeScore: schema.fixtures.homeScore,
      awayScore: schema.fixtures.awayScore,
      homeScorePen: schema.fixtures.homeScorePen,
      awayScorePen: schema.fixtures.awayScorePen,
    })
    .from(schema.fixtures)
    .where(
      or(
        inArray(schema.fixtures.statusCode, [...LIVE_CODES_ARRAY]),
        and(
          inArray(schema.fixtures.statusCode, [
            ...FINISHED_CODES_ARRAY,
            ...INTERRUPTED_CODES_ARRAY,
          ]),
          gte(schema.fixtures.kickoffAt, sql`NOW() - INTERVAL '4 hours'`),
        ),
      ),
    )
    .orderBy(asc(schema.fixtures.id));
  const now = Date.now();
  const fixtures: LiveFixturePatch[] = rows.map(({ updatedAt, ...row }) => ({
    ...row,
    awaitingUpdate:
      ['1H', '2H', 'ET', 'LIVE'].includes(row.statusCode) &&
      now - (updatedAt?.getTime() ?? 0) >=
        (isAtEndOfPlay(row.statusCode, row.minute) ? 90_000 : 240_000),
  }));

  // buildId rides the body so a new deployment flips the ETag (forcing one 200 that delivers the
  // new id to open tabs); unchanged within a deployment, so 304s still apply.
  const body = JSON.stringify({ fixtures, buildId: BUILD_ID });
  const etag = `"${createHash('sha1').update(body).digest('base64url')}"`;
  const headers = {
    'Content-Type': 'application/json',
    ETag: etag,
    'Cache-Control': 'public, max-age=0, must-revalidate, s-maxage=2',
  };

  if (request.headers.get('if-none-match') === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(body, { status: 200, headers });
}
