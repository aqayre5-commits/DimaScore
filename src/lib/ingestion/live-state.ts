import { and, eq, inArray } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import type { NormalizedFixture } from '@/lib/data/types';
import * as schema from '@/lib/db/schema';
import { FINISHED_CODES_ARRAY, isLive } from '@/lib/match-status';
import { mapFixtureToInsert } from './fixtures';

const fixture = schema.fixtures;
export const liveStateColumns = {
  id: fixture.id,
  competitionId: fixture.competitionId,
  seasonYear: fixture.seasonYear,
  statusCode: fixture.statusCode,
  minute: fixture.minute,
  extraMinute: fixture.extraMinute,
  homeScore: fixture.homeScore,
  awayScore: fixture.awayScore,
  homeScorePen: fixture.homeScorePen,
  awayScorePen: fixture.awayScorePen,
  liveRevision: fixture.liveRevision,
  scoreRevision: fixture.scoreRevision,
  eventsRevision: fixture.eventsRevision,
  updatedAt: fixture.updatedAt,
};

export type LiveState = Pick<typeof fixture.$inferSelect, keyof typeof liveStateColumns>;

const finished = new Set<string>(FINISHED_CODES_ARRAY);
const finalStage: Record<string, number> = { FT: 1, AET: 2, PEN: 3 };
const phase: Record<string, number> = { '1H': 1, HT: 2, '2H': 3, ET: 4, BT: 5, P: 6 };
// API-Football's ET label covers both extra-time halves, with BT between them.
const stage = (code: string, minute: number | null) =>
  code === 'ET' && (minute ?? 0) > 105 ? 5.5 : (phase[code] ?? 0);

export function acceptsLiveObservation(previous: LiveState | undefined, next: NormalizedFixture) {
  if (!previous) return true;
  const { short: status, elapsed, extra } = next.status;
  if (finished.has(previous.statusCode) && !finished.has(status)) return false;
  if (finalStage[status] && finalStage[status] < (finalStage[previous.statusCode] ?? 0))
    return false;
  if (!isLive(previous.statusCode) && !finished.has(previous.statusCode)) return true;
  if (status === 'NS' || status === 'TBD') return false;
  if (status === 'LIVE' && previous.statusCode !== 'LIVE') return false;
  const scored = isLive(status) || ['FT', 'AET', 'PEN'].includes(status);
  if (
    scored &&
    ((previous.homeScore != null && next.goals.home == null) ||
      (previous.awayScore != null && next.goals.away == null))
  )
    return false;
  if (!isLive(status)) return true;
  if (
    stage(status, elapsed) > 0 &&
    stage(status, elapsed) < stage(previous.statusCode, previous.minute)
  )
    return false;
  if (elapsed != null && previous.minute != null && elapsed < previous.minute) return false;
  if (
    elapsed === previous.minute &&
    status === previous.statusCode &&
    extra != null &&
    previous.extraMinute != null &&
    extra < previous.extraMinute
  )
    return false;
  return true;
}

export type LivePublication = {
  id: number;
  scoreRevision: number;
  changed: boolean;
  scoreChanged: boolean;
  eventsPending: boolean;
};

async function readStandingBaseline(
  db: NeonHttpDatabase<typeof schema>,
  row: ReturnType<typeof mapFixtureToInsert>,
) {
  // Matchday rounds only. Rules for group stages and play-offs may differ by edition.
  if (!isLive(row.statusCode) || !/^Regular Season(?: - |$)/i.test(row.round ?? '')) return {};
  const table = schema.standings;
  const rows = await db
    .select({ team: table.teamId, group: table.groupLabel, played: table.played })
    .from(table)
    .where(
      and(
        eq(table.competitionId, row.competitionId),
        eq(table.seasonYear, row.seasonYear),
        inArray(table.teamId, [row.homeTeamId, row.awayTeamId]),
      ),
    );
  const home = rows.find((standing) => standing.team === row.homeTeamId);
  const away = rows.find((standing) => standing.team === row.awayTeamId);
  return rows.length === 2 && home && away && home.group === away.group
    ? { standingHomePlayed: home.played, standingAwayPlayed: away.played }
    : {};
}

export async function publishLiveObservation(
  db: NeonHttpDatabase<typeof schema>,
  previous: LiveState | undefined,
  observation: NormalizedFixture,
): Promise<LivePublication | null> {
  if (!acceptsLiveObservation(previous, observation)) return null;
  const row = mapFixtureToInsert(observation);
  const scoreChanged =
    !previous ||
    previous.statusCode !== row.statusCode ||
    previous.homeScore !== row.homeScore ||
    previous.awayScore !== row.awayScore ||
    (row.homeScorePen != null && previous.homeScorePen !== row.homeScorePen) ||
    (row.awayScorePen != null && previous.awayScorePen !== row.awayScorePen);
  const minute = row.minute ?? previous?.minute ?? null;
  const extraMinute =
    row.extraMinute ??
    (minute === previous?.minute && row.statusCode === previous.statusCode
      ? previous.extraMinute
      : null);
  const changed =
    scoreChanged || minute !== previous?.minute || extraMinute !== previous?.extraMinute;
  if (previous?.liveRevision && !changed) {
    return {
      id: row.id,
      scoreRevision: previous.scoreRevision,
      changed: false,
      scoreChanged: false,
      eventsPending: previous.scoreRevision !== previous.eventsRevision,
    };
  }
  const scoreRevision = (previous?.scoreRevision ?? 0) + Number(scoreChanged);
  const liveRevision = (previous?.liveRevision ?? 0) + 1;
  const baseline = previous?.liveRevision ? {} : await readStandingBaseline(db, row);
  const values = { ...row, ...baseline, minute, extraMinute, scoreRevision, liveRevision };
  const result = previous
    ? await db
        .update(fixture)
        .set({
          statusCode: row.statusCode,
          minute,
          extraMinute,
          homeScore: row.homeScore,
          awayScore: row.awayScore,
          homeScoreHt: row.homeScoreHt,
          awayScoreHt: row.awayScoreHt,
          homeScoreFt: row.homeScoreFt,
          awayScoreFt: row.awayScoreFt,
          homeScoreEt: row.homeScoreEt,
          awayScoreEt: row.awayScoreEt,
          homeScorePen: row.homeScorePen ?? previous.homeScorePen,
          awayScorePen: row.awayScorePen ?? previous.awayScorePen,
          ...baseline,
          scoreRevision,
          liveRevision,
          ...(changed ? { updatedAt: new Date() } : {}),
        })
        .where(and(eq(fixture.id, row.id), eq(fixture.liveRevision, previous.liveRevision)))
        .returning({ id: fixture.id })
    : await db.insert(fixture).values(values).onConflictDoNothing().returning({ id: fixture.id });
  return result.length
    ? {
        id: row.id,
        scoreRevision,
        changed,
        scoreChanged,
        eventsPending: scoreRevision !== (previous?.eventsRevision ?? 0),
      }
    : null;
}
