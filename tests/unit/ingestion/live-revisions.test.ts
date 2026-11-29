import { describe, expect, it } from 'vitest';
import { acceptsLiveObservation, type LiveState } from '@/lib/ingestion/live-state';
import { matchesEventScore } from '@/lib/ingestion/event-publication';
import { formatLiveMinute, isAtEndOfPlay } from '@/lib/match-status';
import type { FixtureStatus, NormalizedFixture } from '@/lib/data/types';
import type { StandingRow } from '@/lib/db/queries';
import { overlayLiveStandings } from '@/lib/standings/overlay-live';

const state: LiveState = {
  id: 1,
  competitionId: 200,
  seasonYear: 2026,
  statusCode: '2H',
  minute: 60,
  extraMinute: null,
  homeScore: 1,
  awayScore: 1,
  homeScorePen: null,
  awayScorePen: null,
  liveRevision: 4,
  scoreRevision: 2,
  eventsRevision: 2,
  updatedAt: new Date(),
};
const observation = (
  short: FixtureStatus,
  elapsed: number,
  home: number | null,
  away: number | null,
  extra?: number,
): NormalizedFixture =>
  ({
    status: { short, elapsed, extra, long: short },
    goals: { home, away },
  }) as NormalizedFixture;

describe('live fixture ordering', () => {
  it('accepts a score reduction at the current clock and rejects an earlier packet', () => {
    expect(acceptsLiveObservation(state, observation('2H', 60, 1, 0))).toBe(true);
    expect(acceptsLiveObservation(state, observation('2H', 56, 0, 0))).toBe(false);
    expect(acceptsLiveObservation(state, observation('HT', 45, 1, 0))).toBe(false);
  });

  it('keeps a known score when a partial response loses one side', () => {
    expect(acceptsLiveObservation(state, observation('2H', 61, 1, null))).toBe(false);
    expect(acceptsLiveObservation(state, observation('FT', 90, null, null))).toBe(false);
  });

  it('preserves stoppage time and does not regress confirmed shoot-out results', () => {
    const late = { ...state, minute: 90, extraMinute: 4 };
    expect(acceptsLiveObservation(late, observation('2H', 90, 1, 1, 6))).toBe(true);
    expect(acceptsLiveObservation(late, observation('2H', 90, 1, 0, 2))).toBe(false);
    expect(acceptsLiveObservation(late, observation('FT', 90, 1, 1))).toBe(true);
    expect(
      acceptsLiveObservation({ ...late, statusCode: 'PEN' }, observation('FT', 90, 1, 1)),
    ).toBe(false);
    expect(acceptsLiveObservation({ ...late, statusCode: 'FT' }, observation('2H', 90, 1, 1))).toBe(
      false,
    );
    expect(formatLiveMinute(45, 3)).toBe('45+3′');
    expect(formatLiveMinute(90, 6)).toBe('90+6′');
    expect(formatLiveMinute(105, 0)).toBe('105′');
    expect(isAtEndOfPlay('ET', 92)).toBe(false);
    expect(isAtEndOfPlay('ET', 120)).toBe(true);
  });
});

describe('event publication', () => {
  it('withholds a partial goal list and accepts the revised list after a correction', () => {
    const home = { teamId: 10, type: 'Goal', detail: 'Normal Goal' };
    const away = { teamId: 20, type: 'Goal', detail: 'Own Goal' };
    const scope = { ...state, homeTeamId: 10, awayTeamId: 20, requestedAt: new Date() };
    expect(matchesEventScore([home], scope)).toBe(false);
    expect(matchesEventScore([home, away], scope)).toBe(true);
    expect(matchesEventScore([home], { ...scope, awayScore: 0 })).toBe(true);
    expect(matchesEventScore([], { ...scope, homeScore: 0, awayScore: 0 })).toBe(true);
    expect(matchesEventScore([home, away, { ...home, comments: 'Penalty Shootout' }], scope)).toBe(
      true,
    );
  });
});

describe('standings publication', () => {
  const rows = [10, 20].map(
    (teamId, i): StandingRow => ({
      groupLabel: 'League',
      teamId,
      competitionId: 200,
      seasonYear: 2026,
      rank: i + 1,
      points: 16,
      played: 8,
      won: 5,
      drawn: 1,
      lost: 2,
      goalsFor: 13,
      goalsAgainst: 8,
      goalDiff: 5,
      form: null,
      description: null,
      team: null,
    }),
  );
  const result = {
    id: 123,
    competitionId: 200,
    seasonYear: 2026,
    homeTeamId: 10,
    awayTeamId: 20,
    homeScore: 1,
    awayScore: 0,
    statusCode: '2H',
    standingHomePlayed: 8,
    standingAwayPlayed: 8,
  };
  it('counts the match once per snapshot and excludes unrelated editions', () => {
    const { rows: projected } = overlayLiveStandings(rows, [
      result,
      result,
      { ...result, id: 124, seasonYear: 2025 },
    ]);
    expect(projected[0]).toMatchObject({ played: 9, points: 19 });
  });
  it('carries a final while the official table is unchanged, then uses official totals without doubling', () => {
    const final = { ...result, statusCode: 'FT' };
    const provisional = overlayLiveStandings(rows, [final]);
    expect(provisional.rows[0]).toMatchObject({ played: 9, points: 19 });
    expect(provisional.liveTeamIds.size).toBe(0);
    expect(overlayLiveStandings(provisional.rows, [final]).rows).toBe(provisional.rows);
  });
});
