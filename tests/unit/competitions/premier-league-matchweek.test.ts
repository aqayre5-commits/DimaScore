import { describe, expect, it, vi } from 'vitest';
import {
  getPremierLeagueMatchweek,
  getPremierLeagueXI,
  getPremierLeagueXIPeriods,
} from '@/lib/db/queries/premier-league-matchweek';
import type { FixtureWithTeams } from '@/lib/db/queries';
import { fixtureLineups, fixturePlayerStats, fixtures } from '@/lib/db/schema';

type MatchweekDB = Parameters<typeof getPremierLeagueMatchweek>[0];

function mockDB(
  events: unknown[] = [],
  ratings: unknown[] = [],
  lineups: unknown[] = [],
  onRead?: (table: unknown) => void,
) {
  const data = new Map<unknown, unknown[]>([
    [fixtures, events],
    [fixturePlayerStats, ratings],
    [fixtureLineups, lineups],
  ]);
  return {
    select: () => ({
      from: (table: unknown) => {
        const query = {
          leftJoin: () => query,
          innerJoin: () => query,
          where: () => {
            onRead?.(table);
            return Promise.resolve(data.get(table));
          },
        };
        return query;
      },
    }),
  } as unknown as MatchweekDB;
}

function fixture(
  id: number,
  roundNumber: number,
  changes: Partial<FixtureWithTeams> = {},
): FixtureWithTeams {
  return {
    id,
    round: `Regular Season - ${roundNumber}`,
    roundNumber,
    kickoffAt: new Date(Date.UTC(2026, 11, id)),
    statusCode: 'FT',
    homeTeamId: 41,
    awayTeamId: 42,
    homeScore: 0,
    awayScore: 0,
    homeScoreHt: null,
    awayScoreHt: null,
    homeScorePen: null,
    awayScorePen: null,
    venueId: null,
    homeTeam: null,
    awayTeam: null,
    venue: null,
    ...changes,
  };
}

function player(id: number | null, name: string | null) {
  return {
    id,
    slug: id == null ? null : `player-${id}`,
    first: null,
    last: null,
    names: null,
    fallback: name,
  };
}

const observation = {
  fixtureId: 1,
  scoreRevision: 0,
  eventsRevision: 0,
  eventsObservedAt: new Date('2026-12-01T21:00:00Z'),
};

describe('Premier League matchweek recap', () => {
  it('selects the official matchweek, counts own goals in the score, and deduplicates send-offs', async () => {
    const goal = {
      ...observation,
      event: {
        id: 1,
        type: 'Goal',
        detail: 'Normal Goal',
        teamId: 41,
        minute: 32,
        extraMinute: null,
        comments: null,
      },
      scorer: player(1, 'Home scorer'),
      assister: player(2, 'Home assister'),
    };
    const ownGoal = {
      ...goal,
      event: { ...goal.event, id: 2, detail: 'Own Goal', minute: 68 },
      scorer: player(40, 'Away player'),
      assister: player(null, null),
    };
    const secondYellow = {
      ...goal,
      event: {
        ...goal.event,
        type: 'Card',
        detail: 'Yellow Red Card',
        teamId: 42,
        minute: 90,
        extraMinute: 5,
      },
      scorer: player(40, 'Away player'),
      assister: player(null, null),
    };
    const unknownRed = {
      ...secondYellow,
      event: { ...secondYellow.event, detail: 'Red Card', minute: 79, extraMinute: null },
      scorer: player(null, null),
    };
    const events = [
      goal,
      goal,
      ownGoal,
      secondYellow,
      { ...secondYellow, event: { ...secondYellow.event, detail: 'Red Card' } },
      unknownRed,
    ];
    const normal = fixture(1, 15, { homeScore: 2 });
    const postponed = fixture(2, 15, { statusCode: 'PST', homeScore: null, awayScore: null });
    const moved = fixture(3, 23, { homeScore: 3, awayScore: 1 });
    const recap = await getPremierLeagueMatchweek(
      mockDB(events),
      2026,
      [normal, postponed, moved],
      15,
      'en',
    );

    expect(recap).toMatchObject({
      roundNumber: 15,
      completedMatches: 1,
      totalMatches: 2,
      totalGoals: 2,
      totalAssists: 1,
      totalDismissals: 2,
      eventsMatches: 1,
      highestScoringMatch: { id: 1 },
      topScorers: [{ playerId: 1, total: 1 }],
      topAssisters: [{ playerId: 2, total: 1 }],
      dismissals: [
        { playerId: null, kind: 'redCard', minute: 79 },
        { playerId: 40, kind: 'secondYellow', minute: 90, extraMinute: 5, fixtureId: 1 },
      ],
    });
  });

  it('distinguishes an observed empty timeline from a missing or superseded timeline', async () => {
    const match = fixture(1, 15, { scoreRevision: 2 });
    const covered = { ...observation, event: null, scoreRevision: 2, eventsRevision: 2 };
    const stale = { ...covered, eventsRevision: 1 };

    expect(
      await getPremierLeagueMatchweek(mockDB([covered]), 2026, [match], 16, 'en'),
    ).toMatchObject({ roundNumber: 15, eventsMatches: 1, totalAssists: 0, totalDismissals: 0 });
    expect(await getPremierLeagueMatchweek(mockDB([stale]), 2026, [match], 15, 'en')).toMatchObject(
      { eventsMatches: 0, totalAssists: null, totalDismissals: null },
    );
    expect(
      await getPremierLeagueMatchweek(
        mockDB([
          {
            ...covered,
            eventsObservedAt: null,
          },
        ]),
        2026,
        [match],
        15,
        'en',
      ),
    ).toMatchObject({ eventsMatches: 0, totalAssists: null, totalDismissals: null });
  });

  it('builds a complete XI from 60-minute appearances and uses saved position and fixture kit', async () => {
    const positions = ['G', 'D', 'D', 'D', 'D', 'M', 'M', 'M', 'F', 'F', 'F', 'F'];
    const ratings = positions.map((position, index) => ({
      fixtureId: 1,
      teamId: index % 2 === 0 ? 41 : 42,
      playerId: index + 1,
      position,
      rating: index === 11 ? '10.0' : '8.5',
      minutes: index === 11 ? 59 : 90,
      slug: `player-${index + 1}`,
      names: { en: `Player ${index + 1}` },
      first: null,
      last: null,
      birthDate: null,
    }));
    const kit = { primary: '#EDAE3C', number: '#000000', border: '#EDAE3C', source: 'api' };
    const lineups = [
      {
        fixtureId: 1,
        teamId: 41,
        starters: [{ player: { id: 1, number: '13' } }],
        substitutes: [],
        colors: { goalkeeper: kit },
      },
    ];
    const recap = await getPremierLeagueMatchweek(
      mockDB([], ratings, lineups),
      2026,
      [fixture(1, 15)],
      15,
      'en',
    );
    expect(recap?.ratedMatches).toBe(1);
    expect(recap?.eleven?.formation).toBe('4-3-3');
    expect(recap?.eleven?.goalkeeper).toMatchObject({
      playerId: 1,
      position: 'G',
      shirtNumber: 13,
      kit,
    });
    expect(recap?.eleven?.defenders).toHaveLength(4);
    expect(recap?.eleven?.midfielders).toHaveLength(3);
    expect(recap?.eleven?.forwards.map((entry) => entry.playerId)).toEqual([9, 10, 11]);
    expect(recap?.ratingLeaders.F.map((entry) => entry.playerId)).toEqual([9, 10, 11]);
  });

  it.each([
    { formation: '4-4-2', lastDefender: '9.0', lastMidfielder: '6.0', roles: [4, 4, 2] },
    { formation: '3-5-2', lastDefender: '6.0', lastMidfielder: '9.0', roles: [3, 5, 2] },
  ])('selects $formation when its eligible XI has the highest rating total', async (sample) => {
    const rows = [
      rating(1, 41, 1, 'G', '8.0'),
      ...[2, 3, 4, 5].map((id) => rating(1, 41, id, 'D', id === 5 ? sample.lastDefender : '8.0')),
      ...[6, 7, 8, 9, 10].map((id) =>
        rating(1, 42, id, 'M', id === 10 ? sample.lastMidfielder : '8.0'),
      ),
      ...[11, 12, 13].map((id) => rating(1, 42, id, 'F', id === 13 ? '6.0' : '8.0')),
    ];
    const result = await getPremierLeagueXI(mockDB([], rows), 2026, [fixture(1, 15)], 15, 'en');
    expect(result?.eleven?.formation).toBe(sample.formation);
    expect([
      result?.eleven?.defenders.length,
      result?.eleven?.midfielders.length,
      result?.eleven?.forwards.length,
    ]).toEqual(sample.roles);
  });

  it.each([
    { lastForwardMinutes: 60, formation: '4-4-2' },
    { lastForwardMinutes: 90, formation: '4-3-3' },
  ])('breaks tied aggregate ratings by minutes and then preset order', async (sample) => {
    const roles = ['G', 'D', 'D', 'D', 'D', 'M', 'M', 'M', 'M', 'M', 'F', 'F', 'F'];
    const rows = roles.map((role, index) =>
      rating(
        1,
        index % 2 === 0 ? 41 : 42,
        index + 1,
        role,
        '8.0',
        index === 12 ? sample.lastForwardMinutes : 90,
      ),
    );
    const result = await getPremierLeagueXI(
      mockDB([], rows.reverse()),
      2026,
      [fixture(1, 15)],
      15,
      'en',
    );
    expect(result?.eleven?.formation).toBe(sample.formation);
    expect(result?.eleven?.midfielders.map((player) => player.playerId)).toEqual(
      sample.formation === '4-4-2' ? [6, 7, 8, 9] : [6, 7, 8],
    );
  });

  it('optimizes different recorded roles for players with two fixtures in the same week', async () => {
    const roles = ['G', 'D', 'D', 'D', 'M', 'M', 'M', 'F', 'F'];
    const fixed = roles.map((role, index) =>
      rating(1, index % 2 === 0 ? 41 : 42, index + 1, role, '8.0'),
    );
    const flexible = [
      rating(1, 41, 10, 'D', '9.9'),
      rating(2, 41, 10, 'F', '9.7'),
      rating(1, 42, 11, 'M', '7.0'),
      rating(2, 42, 11, 'D', '9.6'),
    ];
    const schedule = [fixture(1, 15), fixture(2, 15)];
    const result = await getPremierLeagueXI(
      mockDB([], [...flexible.reverse(), ...fixed]),
      2026,
      schedule,
      15,
      'en',
    );
    expect(result?.eleven?.formation).toBe('4-3-3');
    expect(result?.eleven?.defenders[0]).toMatchObject({
      playerId: 11,
      fixtureId: 2,
      position: 'D',
      rating: 9.6,
    });
    expect(result?.eleven?.forwards[0]).toMatchObject({
      playerId: 10,
      fixtureId: 2,
      position: 'F',
      rating: 9.7,
    });
    expect(result?.eleven?.midfielders.map((player) => player.playerId)).toEqual([5, 6, 7]);
    const withoutEnoughPlayers = await getPremierLeagueXI(
      mockDB([], [...flexible.filter((player) => player.playerId !== 11), ...fixed]),
      2026,
      schedule,
      15,
      'en',
    );
    expect(withoutEnoughPlayers?.eleven).toBeNull();
  });
});

function finishedSeason() {
  const clubs = Array.from({ length: 20 }, (_, index) => index + 41);
  const firstHalf = Array.from({ length: 19 }, (_, round) => {
    const matches = clubs.slice(0, 10).map((homeTeamId, index) => {
      const awayTeamId = clubs[clubs.length - index - 1];
      return {
        ...fixture(round * 10 + index + 1, round + 1),
        homeTeamId,
        awayTeamId,
      };
    });
    clubs.splice(1, 0, clubs.pop()!);
    return matches;
  }).flat();
  return [
    ...firstHalf,
    ...firstHalf.map(({ id, roundNumber, homeTeamId, awayTeamId }) => ({
      ...fixture(id + 190, roundNumber! + 19),
      homeTeamId: awayTeamId,
      awayTeamId: homeTeamId,
    })),
  ];
}

function rating(
  fixtureId: number,
  teamId: number,
  playerId: number,
  position: string,
  value = '8.0',
  minutes = 90,
) {
  return {
    fixtureId,
    teamId,
    playerId,
    position,
    minutes,
    rating: value,
    slug: `player-${playerId}`,
    first: null,
    last: null,
    names: { en: `Player ${playerId}` },
    birthDate: null,
  };
}

function twoSidedCoverage(matches: ReturnType<typeof finishedSeason>) {
  return matches.flatMap(({ id, homeTeamId, awayTeamId }) => [
    rating(id, homeTeamId, 1000 + homeTeamId, 'G', '6.0', 1),
    rating(id, awayTeamId, 1000 + awayTeamId, 'G', '6.0', 1),
  ]);
}

describe('Premier League XI periods', () => {
  it('lists valid played rounds and opens a season only after every pairing has a final score', () => {
    const schedule = finishedSeason();
    const postponed = { ...schedule[0], roundNumber: 38 };
    const cancelled = { ...postponed, id: 1000, statusCode: 'CANC', homeScore: null };
    const relabelled = [postponed, ...schedule.slice(1), cancelled];
    expect(getPremierLeagueXIPeriods(relabelled)).toEqual({
      matchweeks: Array.from({ length: 38 }, (_, index) => 38 - index),
      seasonComplete: true,
    });
    expect(getPremierLeagueXIPeriods(schedule.slice(1)).seasonComplete).toBe(false);
    expect(
      getPremierLeagueXIPeriods([...schedule.slice(1), { ...schedule[1], id: 1000 }])
        .seasonComplete,
    ).toBe(false);
    expect(
      getPremierLeagueXIPeriods([...schedule, { ...postponed, id: 1000, homeScore: 1 }])
        .seasonComplete,
    ).toBe(false);
    expect(
      getPremierLeagueXIPeriods([
        fixture(1, 39),
        fixture(2, 12, { statusCode: 'NS' }),
        fixture(3, 10),
      ]),
    ).toEqual({ matchweeks: [10], seasonComplete: false });
  });

  it('reads the selected week without event data and skips unplayed or invalid periods', async () => {
    const onRead = vi.fn();
    const ratings = [rating(1, 41, 1, ' g '), rating(1, 42, 2, 'F')];
    const db = mockDB([], ratings, [], onRead);
    const schedule = [
      fixture(1, 4),
      fixture(2, 4, { statusCode: 'NS' }),
      fixture(3, 5, { statusCode: 'NS' }),
    ];
    for (const period of [5, 39, 'season'] as const) {
      expect(await getPremierLeagueXI(db, 2026, schedule, period, 'en')).toBeNull();
    }
    expect(onRead).not.toHaveBeenCalled();

    expect(await getPremierLeagueXI(db, 2026, schedule, 4, 'en')).toMatchObject({
      ratedMatches: 1,
      totalMatches: 2,
      ratingLeaders: { G: [{ playerId: 1 }], F: [{ playerId: 2 }] },
    });
    expect(onRead.mock.calls.map(([table]) => table)).toEqual([fixturePlayerStats, fixtureLineups]);
  });

  it('requires 90% two-sided ratings and a complete eligible team', async () => {
    const schedule = finishedSeason();
    const ratings = [
      ...twoSidedCoverage(schedule.slice(0, 341)),
      rating(schedule[341].id, schedule[341].homeTeamId, 1, 'G'),
      rating(schedule[341].id, schedule[341].awayTeamId, 2, 'F', '11.0'),
    ];
    const onRead = vi.fn();
    const unavailable = {
      totalMatches: 380,
      eleven: null,
      ratingLeaders: { G: [], D: [], M: [], F: [] },
    };
    expect(
      await getPremierLeagueXI(mockDB([], ratings, [], onRead), 2026, schedule, 'season', 'en'),
    ).toEqual({
      ...unavailable,
      ratedMatches: 341,
    });
    expect(
      await getPremierLeagueXI(
        mockDB([], twoSidedCoverage(schedule.slice(0, 342)), [], onRead),
        2026,
        schedule,
        'season',
        'en',
      ),
    ).toEqual({ ...unavailable, ratedMatches: 342 });
    expect(onRead.mock.calls.map(([table]) => table)).toEqual([
      fixturePlayerStats,
      fixturePlayerStats,
    ]);
  });

  it('selects eleven distinct players by weighted season rating, primary role and rated minutes', async () => {
    const schedule = finishedSeason();
    const covered = schedule.slice(0, 342);
    const appearances = covered.filter(
      ({ homeTeamId, awayTeamId }) => homeTeamId === 41 || awayTeamId === 41,
    );
    const transferred = covered[341];
    const latestClub =
      transferred.homeTeamId === 41 ? transferred.awayTeamId : transferred.homeTeamId;
    const roles = ['G', ' d ', 'D', 'D', 'D', 'M', 'M', 'M', 'F', 'F', 'F', 'F', 'F'];
    const ratings = [
      ...twoSidedCoverage(covered),
      ...roles.flatMap((position, index) =>
        appearances
          .slice(0, 19)
          .map(({ id }, appearance) =>
            rating(
              id,
              41,
              index + 1,
              position,
              index === 12 ? '9.9' : '8.0',
              index === 12 && appearance === 18 ? 89 : 90,
            ),
          ),
      ),
      rating(transferred.id, latestClub, 2, 'M', '8.0', 75),
      rating(appearances[19].id, 41, 9, 'F', '8.2', 90),
      rating(appearances[19].id, 41, 12, 'F', '8.1', 30),
      rating(appearances[19].id, 41, 13, 'F', '10.0', 200),
      rating(schedule[379].id, schedule[379].homeTeamId, 10, 'F', '10.0', 90),
    ];
    const kit = { primary: '#AA0000', number: '#FFFFFF', border: '#AA0000', source: 'api' };
    const lineups = [
      {
        fixtureId: transferred.id,
        teamId: latestClub,
        starters: [{ player: { id: 2, number: 23 } }],
        substitutes: [],
        colors: { player: kit },
      },
    ];
    // Input order need not match kickoff order or ranking order.
    const view = await getPremierLeagueXI(
      mockDB([], ratings.reverse(), lineups),
      2026,
      schedule,
      'season',
      'en',
    );
    expect(view?.ratedMatches).toBe(342);
    expect(view?.eleven?.goalkeeper.playerId).toBe(1);
    expect(view?.eleven?.defenders.map((player) => player.playerId)).toEqual([2, 3, 4, 5]);
    expect(view?.eleven?.defenders[0]).toMatchObject({
      teamId: latestClub,
      fixtureId: transferred.id,
      kit,
      shirtNumber: 23,
      position: 'D',
      minutesPlayed: 1785,
    });
    expect(view?.eleven?.midfielders.map((player) => player.playerId)).toEqual([6, 7, 8]);
    expect(view?.eleven?.forwards.map((player) => player.playerId)).toEqual([9, 12, 10]);
    expect(view?.eleven?.forwards[0]?.rating).toBeCloseTo(8.01);
    expect(view?.eleven?.forwards[1]?.rating).toBeCloseTo(
      (19 * 90 * 8 + 30 * 8.1) / (19 * 90 + 30),
      6,
    );
    expect(view?.eleven?.forwards[2]?.minutesPlayed).toBe(1710);
    expect(view?.ratingLeaders).toEqual({ G: [], D: [], M: [], F: [] });
  });
});
