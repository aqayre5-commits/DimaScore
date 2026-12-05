import { describe, expect, it } from 'vitest';
import {
  PREMIER_LEAGUE_ID,
  pickCompetitionOverview,
  selectPremierLeagueFeatured,
} from '@/lib/competitions/premier-league-featured';
import { selectHomeFeatured, type HomeRankingFixture } from '@/lib/home/ranking';
import type { FixtureWithTeams } from '@/lib/db/queries';

const season = 2026;
const now = Date.parse('2026-12-02T18:00:00Z');

function fixture(id: number, overrides: Partial<HomeRankingFixture> = {}): HomeRankingFixture {
  return {
    id,
    competitionId: PREMIER_LEAGUE_ID,
    seasonYear: season,
    homeTeamId: 10001,
    awayTeamId: 10002,
    kickoffAt: '2026-12-02T20:00:00Z',
    statusCode: 'NS',
    round: 'Regular Season - 13',
    ...overrides,
  };
}

describe('Premier League featured fixtures', () => {
  it('prioritizes a live league match and excludes other competitions and seasons', () => {
    const live = fixture(1, { kickoffAt: '2026-12-02T17:00:00Z', statusCode: '2H' });
    const upcoming = fixture(2);
    const laLiga = fixture(3, {
      ...live,
      id: 3,
      competitionId: 140,
      homeTeamId: 529,
      awayTeamId: 541,
    });
    const archived = fixture(4, {
      ...live,
      id: 4,
      seasonYear: 2025,
      homeTeamId: 50,
      awayTeamId: 33,
    });

    const selected = selectPremierLeagueFeatured([laLiga, upcoming, archived, live], season, now);
    expect(selected.hero).toBe(live);
    expect(selected.upcoming).toEqual([upcoming]);
  });

  it('ranks concurrent live fixtures by league club appeal and rivalries', () => {
    const kickoffAt = '2026-12-02T17:45:00Z';
    const routine = fixture(1, { kickoffAt, statusCode: '1H', homeTeamId: 40 });
    const derby = fixture(2, { kickoffAt, statusCode: '1H', homeTeamId: 50, awayTeamId: 33 });

    expect(selectPremierLeagueFeatured([routine, derby], season, now).hero).toBe(derby);
    expect(selectPremierLeagueFeatured([derby, routine], season, now).hero).toBe(derby);
  });

  it('selects three important upcoming fixtures and displays them in kickoff order', () => {
    const derby = fixture(1, { homeTeamId: 50, awayTeamId: 33 });
    const first = fixture(2, { kickoffAt: '2026-12-02T18:30:00Z', homeTeamId: 49 });
    const last = fixture(3, { kickoffAt: '2026-12-02T21:00:00Z', homeTeamId: 42 });
    const middle = fixture(4, { kickoffAt: '2026-12-02T19:00:00Z', homeTeamId: 40 });
    const routine = fixture(5, { kickoffAt: '2026-12-02T18:15:00Z' });

    expect(selectPremierLeagueFeatured([routine, last, first, middle, derby], season, now)).toEqual(
      {
        hero: derby,
        upcoming: [first, middle, last],
      },
    );
  });

  it('promotes confirmed kickoffs and uses the newest result revision once', () => {
    const kickoff = Date.parse('2026-12-02T19:00:00Z');
    const planned = fixture(1, { kickoffAt: new Date(kickoff), liveRevision: 1 });
    const tomorrow = fixture(2, { kickoffAt: '2026-12-03T18:00:00Z' });
    const playing = { ...planned, statusCode: '1H', liveRevision: 2, homeScore: 0, awayScore: 0 };
    const final = { ...playing, statusCode: 'FT', liveRevision: 3, homeScore: 2 };
    const corrected = { ...final, liveRevision: 4, homeScore: 1 };

    expect(selectPremierLeagueFeatured([planned, tomorrow], season, now)).toEqual({
      hero: planned,
      upcoming: [tomorrow],
    });
    expect(
      selectPremierLeagueFeatured([planned, playing, tomorrow], season, kickoff + 60_000),
    ).toEqual({
      hero: playing,
      upcoming: [tomorrow],
    });
    expect(
      selectPremierLeagueFeatured(
        [final, tomorrow, corrected, playing],
        season,
        kickoff + 7_200_000,
      ),
    ).toEqual({
      hero: corrected,
      upcoming: [tomorrow],
    });
  });

  it('excludes stale schedules and previous results from the current feature window', () => {
    const overdue = fixture(1, { kickoffAt: '2026-12-02T17:00:00Z' });
    const postponed = fixture(2, { statusCode: 'PST' });
    const awaiting = fixture(3, { statusCode: '1H', awaitingUpdate: true });
    const oldFinal = fixture(4, {
      kickoffAt: '2025-05-25T15:00:00Z',
      statusCode: 'FT',
      seasonYear: 2025,
      homeScore: 1,
      awayScore: 0,
    });

    expect(
      selectPremierLeagueFeatured([overdue, postponed, awaiting, oldFinal], season, now),
    ).toEqual({
      hero: null,
      upcoming: [],
    });
    expect(selectPremierLeagueFeatured([oldFinal, fixture(5)], 2025, now)).toEqual({
      hero: oldFinal,
      upcoming: [],
    });
  });

  it('uses the next known kickoff or last confirmed result on quiet dates', () => {
    const result = fixture(1, {
      kickoffAt: '2026-12-01T17:00:00Z',
      statusCode: 'FT',
      homeScore: 1,
      awayScore: 1,
    });
    const incomplete = fixture(2, {
      kickoffAt: '2026-12-01T18:00:00Z',
      statusCode: 'FT',
      homeScore: 1,
    });
    const staleLive = fixture(3, { kickoffAt: '2026-11-30T17:00:00Z', statusCode: '2H' });
    const scheduled = fixture(4, { kickoffAt: '2026-12-06T16:00:00Z', liveRevision: 1 });
    const cancelled = { ...scheduled, statusCode: 'CANC', liveRevision: 2 };
    const later = fixture(5, { kickoffAt: '2026-12-07T19:00:00Z', homeTeamId: 50, awayTeamId: 33 });
    const pool = [result, incomplete, staleLive, scheduled, later];

    expect(selectPremierLeagueFeatured(pool, season, now)).toEqual({
      hero: scheduled,
      upcoming: [],
    });
    expect(selectPremierLeagueFeatured([...pool, cancelled], season, now).hero).toBe(later);
    expect(
      selectPremierLeagueFeatured(
        [result, incomplete, staleLive, scheduled, cancelled],
        season,
        now,
      ),
    ).toEqual({
      hero: result,
      upcoming: [],
    });
    expect(selectHomeFeatured(pool, { now }).hero).toBeNull();
  });
});

describe('competition overview rail', () => {
  const homeTeam = {
    id: 10001,
    slug: 'home',
    name: { en: 'Home' },
    shortName: { en: 'Home' },
    code: null,
    countryCode: null,
    logoUrl: null,
    isNational: false,
  };
  const awayTeam = {
    ...homeTeam,
    id: 10002,
    slug: 'away',
    name: { en: 'Away' },
    shortName: { en: 'Away' },
  };
  const match = (
    id: number,
    kickoffAt: string,
    overrides: Partial<FixtureWithTeams> = {},
  ): FixtureWithTeams => ({
    id,
    kickoffAt: new Date(kickoffAt),
    round: 'Round of 64',
    roundNumber: null,
    statusCode: 'NS',
    homeTeamId: homeTeam.id,
    awayTeamId: awayTeam.id,
    homeScore: null,
    awayScore: null,
    homeScoreHt: null,
    awayScoreHt: null,
    homeScorePen: null,
    awayScorePen: null,
    venueId: null,
    homeTeam,
    awayTeam,
    venue: null,
    ...overrides,
  });

  it('fills the rail with later confirmed matches and skips placeholder opponents', () => {
    const hero = match(1, '2026-12-10T18:00:00Z');
    const next = match(2, '2026-12-10T19:00:00Z');
    const placeholder = match(3, '2026-12-10T18:30:00Z', { awayTeam: null });
    expect(pickCompetitionOverview([placeholder, next, hero], 3, season, true, now)).toEqual({
      hero,
      rail: [next],
      railKind: 'upcoming',
    });
  });

  it.each([true, false])(
    'lists scored results for edition current=%s between rounds',
    (isCurrent) => {
      const score = { statusCode: 'FT', homeScore: 1, awayScore: 0 };
      const hero = match(1, '2026-12-01T20:00:00Z', score);
      const result = match(2, '2026-12-01T19:00:00Z', score);
      const incomplete = match(3, '2026-12-01T19:30:00Z', { statusCode: 'FT' });
      expect(
        pickCompetitionOverview([incomplete, result, hero], 143, season, isCurrent, now),
      ).toEqual({
        hero,
        rail: [result],
        railKind: 'results',
      });
    },
  );
});
