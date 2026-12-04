import { cacheLife } from 'next/cache';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { fixtures, seasons, standings } from '@/lib/db/schema';
import { getLeagueFixtures } from '@/lib/db/queries/league';
import { PREMIER_LEAGUE_ID } from '@/lib/competitions/premier-league-featured';
import { matchHref } from '@/lib/seo/match-slug';
import { teamLabel } from '@/lib/i18n/localized-names';
import type { Locale } from '@/lib/i18n/config';
import { SCORED_STATUSES_ARRAY } from '@/lib/match-status';
import { toSiteDateKey } from '@/lib/utils/date';
import {
  buildStandingsTrackerEdition,
  isTrackerResult,
  trackerRoundNumber,
  type TrackerEdition,
  type TrackerFixture,
  type TrackerTeam,
} from './standings-tracker';

const TEAM_COUNT = 20;
const MATCH_COUNT = TEAM_COUNT * (TEAM_COUNT - 1);
const EARLIEST_SEASON = 2022;

// A final standings snapshot can reveal an adjustment, but it cannot tell us when a deduction
// first affected the table. Only editions without an undated adjustment may be reconstructed.
export async function getStandingsTrackerSeasons(): Promise<number[]> {
  'use cache';
  cacheLife('season');

  const tableStage = sql<boolean>`lower(${fixtures.round}) ~ '^(regular season|league)[[:space:]]*-[[:space:]]*[0-9]+$'`;
  const withScores = and(
    inArray(fixtures.statusCode, [...SCORED_STATUSES_ARRAY]),
    sql<boolean>`${fixtures.homeScore} >= 0 and ${fixtures.awayScore} >= 0`,
  );
  const coverage = await db
    .select({
      year: seasons.year,
      isCurrent: seasons.isCurrent,
      matches:
        sql<number>`count(distinct (${fixtures.homeTeamId}, ${fixtures.awayTeamId}))`.mapWith(
          Number,
        ),
      scored: sql<number>`count(distinct (${fixtures.homeTeamId}, ${fixtures.awayTeamId}))
        filter (where ${withScores})`.mapWith(Number),
      adjustment: sql<boolean>`exists (
        select 1 from ${standings}
        where ${standings.competitionId} = ${seasons.competitionId}
          and ${standings.seasonYear} = ${seasons.year}
          and ${standings.points} <> 3 * ${standings.won} + ${standings.drawn}
      )`,
    })
    .from(seasons)
    .innerJoin(
      fixtures,
      and(
        eq(fixtures.competitionId, seasons.competitionId),
        eq(fixtures.seasonYear, seasons.year),
        tableStage,
        sql<boolean>`${fixtures.homeTeamId} <> ${fixtures.awayTeamId}`,
      ),
    )
    .where(eq(seasons.competitionId, PREMIER_LEAGUE_ID))
    .groupBy(seasons.competitionId, seasons.year, seasons.isCurrent);

  return coverage
    .filter(
      (record) =>
        record.year >= EARLIEST_SEASON &&
        !record.adjustment &&
        record.matches === MATCH_COUNT &&
        (record.isCurrent ? record.scored > 0 : record.scored === MATCH_COUNT),
    )
    .map(({ year }) => year)
    .sort((a, b) => b - a);
}

export async function getStandingsTrackerEdition(
  seasonYear: number,
  locale: Locale,
): Promise<TrackerEdition | null> {
  'use cache';
  cacheLife('season');

  if (seasonYear < EARLIEST_SEASON) return null;

  const [rows, official] = await Promise.all([
    getLeagueFixtures(db, PREMIER_LEAGUE_ID, seasonYear),
    db
      .select({
        teamId: standings.teamId,
        points: standings.points,
        played: standings.played,
        won: standings.won,
        drawn: standings.drawn,
        goalDifference: standings.goalDiff,
      })
      .from(standings)
      .where(
        and(eq(standings.competitionId, PREMIER_LEAGUE_ID), eq(standings.seasonYear, seasonYear)),
      ),
  ]);

  // Avoid fabricating the week a deduction appeared. A dated, verified adjustment list can be
  // passed to the model when available. Only a final snapshot exists in the current provider data.
  if (official.some((r) => r.won != null && r.drawn != null && r.points !== 3 * r.won + r.drawn)) {
    return null;
  }

  const teams = new Map<number, TrackerTeam & { sortName: string }>();
  const schedule: TrackerFixture[] = [];
  for (const fixture of rows) {
    const roundNumber = trackerRoundNumber(fixture.round, fixture.roundNumber);
    const { homeTeam, awayTeam } = fixture;
    if (!roundNumber || !homeTeam || !awayTeam || homeTeam.id === awayTeam.id) continue;
    for (const team of [homeTeam, awayTeam]) {
      teams.set(team.id, {
        id: team.id,
        name: teamLabel(team, locale),
        sortName: teamLabel(team, 'en'),
        logo: team.logoUrl,
      });
    }
    const kickoff = new Date(fixture.kickoffAt);
    schedule.push({
      id: fixture.id,
      roundNumber,
      day: toSiteDateKey(kickoff),
      kickoffAt: kickoff.toISOString(),
      homeTeamId: homeTeam.id,
      awayTeamId: awayTeam.id,
      homeScore: fixture.homeScore,
      awayScore: fixture.awayScore,
      status: fixture.statusCode,
      href: matchHref(locale, {
        id: fixture.id,
        homeSlug: homeTeam.slug,
        awaySlug: awayTeam.slug,
      }),
    });
  }

  // A complete regular-season schedule defines the participant set and catches a missing or
  // duplicated pairing before it can look like a valid historical rank.
  const pairs = new Set(
    schedule.map(({ homeTeamId, awayTeamId }) => [homeTeamId, awayTeamId].join(':')),
  );
  if (teams.size !== TEAM_COUNT || pairs.size !== MATCH_COUNT) return null;
  // If a provider replaces one fixture id with another for the same matchup, keep the scored
  // record. An unplayed placeholder must never block its rescheduled result.
  const chosen = new Map<string, TrackerFixture>();
  for (const fixture of schedule) {
    const key = [fixture.homeTeamId, fixture.awayTeamId].join(':');
    const existing = chosen.get(key);
    if (existing && isTrackerResult(existing) && isTrackerResult(fixture)) {
      if (existing.homeScore !== fixture.homeScore || existing.awayScore !== fixture.awayScore) {
        return null;
      }
    }
    if (!existing || isTrackerResult(fixture) || !isTrackerResult(existing))
      chosen.set(key, fixture);
  }

  const edition = buildStandingsTrackerEdition({
    seasonYear,
    teams: [...teams.values()],
    fixtures: [...chosen.values()],
    today: toSiteDateKey(new Date()),
  });
  const last = edition.weeks.at(-1);
  if (!last) return null;
  const calculated = new Map(last.rows.map((row) => [row.teamId, row]));
  // Compare only like-for-like counts. An already-updated official table can be ahead of the
  // latest completed matchweek, and a provider snapshot can still lag fixtures.
  for (const row of official) {
    const tracked = row.teamId != null ? calculated.get(row.teamId) : undefined;
    if (
      tracked?.played === row.played &&
      (tracked.points !== row.points ||
        (row.goalDifference != null && tracked.goalDifference !== row.goalDifference))
    ) {
      return null;
    }
  }
  return edition;
}
