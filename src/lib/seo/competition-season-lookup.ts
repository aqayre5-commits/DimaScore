/** Seasons snapshot for the middleware redirect (short in-memory cache; throws if the DB is down). */

import { db } from '@/lib/db/client';
import { and, eq } from 'drizzle-orm';
import {
  getAvailableSeasons,
  getCompetitionById,
  getCurrentSeasonYear,
} from '@/lib/db/queries/league';
import { fixtures, standings } from '@/lib/db/schema';
import type { CompetitionRoundSnapshot } from '@/lib/seo/competition-rounds';
import type { SeasonSnapshot } from '@/lib/seo/competition-season-redirect';

const TTL_MS = 60_000;
const cache = new Map<number, { at: number; value: SeasonSnapshot }>();
const roundCache = new Map<string, { at: number; value: CompetitionRoundSnapshot }>();

export async function lookupSeasonSnapshot(competitionId: number): Promise<SeasonSnapshot> {
  const hit = cache.get(competitionId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const [availableSeasons, currentSeasonYear] = await Promise.all([
    getAvailableSeasons(db, competitionId, false),
    getCurrentSeasonYear(db, competitionId),
  ]);
  const value = { availableSeasons, currentSeasonYear };
  cache.set(competitionId, { at: Date.now(), value });
  return value;
}

export async function lookupCompetitionRounds(
  competitionId: number,
  seasonYear: number,
): Promise<CompetitionRoundSnapshot> {
  const key = `${competitionId}:${seasonYear}`;
  const hit = roundCache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const [competition, rounds, groups] = await Promise.all([
    getCompetitionById(db, competitionId),
    db
      .selectDistinct({ round: fixtures.round, roundNumber: fixtures.roundNumber })
      .from(fixtures)
      .where(and(eq(fixtures.competitionId, competitionId), eq(fixtures.seasonYear, seasonYear))),
    db
      .selectDistinct({ label: standings.groupLabel })
      .from(standings)
      .where(and(eq(standings.competitionId, competitionId), eq(standings.seasonYear, seasonYear))),
  ]);
  const value = {
    type: competition?.type ?? '',
    rounds,
    groupLabels: groups.map((row) => row.label),
  };
  roundCache.set(key, { at: Date.now(), value });
  return value;
}
