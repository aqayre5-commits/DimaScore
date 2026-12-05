import { describe, expect, it, vi } from 'vitest';
import {
  getCupXI,
  getCupXIOverview,
  getLeagueXI,
  getLeagueXIOverview,
  getPremierLeagueMatchweek,
  getPremierLeagueXI,
  getPremierLeagueXIPeriods,
} from '@/lib/db/queries/premier-league-matchweek';
import { cupXIRounds } from '@/lib/competitions/competition-xi-rounds';
import type { FixtureWithTeams } from '@/lib/db/queries';
import { fixtureLineups, fixturePlayerStats } from '@/lib/db/schema';

type MatchweekDB = Parameters<typeof getPremierLeagueMatchweek>[0];

function mockDB(
  ratings: unknown[] = [],
  lineups: unknown[] = [],
  onRead?: (table: unknown) => void,
  homeSamples: unknown[] = [],
) {
  const data = new Map<unknown, unknown[]>([
    [fixturePlayerStats, ratings],
    [fixtureLineups, lineups],
  ]);
  return {
    select: () => ({
      from: (table: unknown) => {
        const query = {
          innerJoin: () => query,
          where: () => {
            onRead?.(table);
            return Object.assign(Promise.resolve(data.get(table)), {
              groupBy: () => Promise.resolve(homeSamples),
            });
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

describe('cup round XI', () => {
  it('follows UEFA matchdays and excludes qualifying rounds and standalone qualifiers', () => {
    const fixtures = [
      fixture(1, -38, { round: '2nd Qualifying Round' }),
      fixture(2, 0, { round: 'Play-offs' }),
      fixture(3, 4, { round: 'League Stage - 4' }),
      fixture(4, 5, { round: 'League Stage - 5' }),
      fixture(5, 4, { round: 'League Stage - 4' }),
      fixture(6, 0, { round: 'Knockout Round Play-offs' }),
    ];

    expect(
      cupXIRounds(2, 2026, fixtures).map(({ key, fixtures: matches }) => ({
        key,
        ids: matches.map(({ id }) => id),
      })),
    ).toEqual([
      { key: 'round:knockout-round-play-offs', ids: [6] },
      { key: 'round:league-stage-5', ids: [4] },
      { key: 'round:league-stage-4', ids: [3, 5] },
    ]);
    expect(cupXIRounds(36, 2027, fixtures)).toEqual([]);
  });

  it('uses both extra-time and shootout results for their published knockout round', async () => {
    const fixtures = [
      fixture(1, 0, { round: '8th Finals', statusCode: 'AET' }),
      fixture(2, 0, { round: 'Round of 16', statusCode: 'PEN' }),
      fixture(3, 0, { round: 'Quarter-finals', statusCode: 'NS' }),
    ];
    const positions = ['G', 'D', 'D', 'D', 'D', 'M', 'M', 'M', 'F', 'F', 'F'];
    const rows = [1, 2].flatMap((fixtureId) =>
      positions.map((position, index) =>
        rating(fixtureId, index % 2 === 0 ? 41 : 42, fixtureId * 100 + index, position),
      ),
    );
    const db = mockDB(rows);

    expect(await getCupXIOverview(db, 45, 2026, fixtures, 'en')).toMatchObject({
      selected: 'round:round-of-16',
      view: { ratedMatches: 2, totalMatches: 2, eleven: { formation: '4-3-3' } },
      rounds: [{ key: 'round:round-of-16', label: 'Round of 16' }],
    });
    expect(await getCupXI(db, 45, 2026, fixtures, 'round:quarter-finals', 'en')).toBeNull();
    expect(await getCupXIOverview(mockDB(), 45, 2026, fixtures, 'en')).toMatchObject({
      selected: 'round:round-of-16',
      view: null,
    });
  });
});

describe('Premier League matchweek XI', () => {
  it('prefers the active played week and falls back to the latest finished match', async () => {
    const onRead = vi.fn();
    const db = mockDB([rating(1, 41, 1, 'G'), rating(1, 42, 2, 'F')], [], onRead);
    const fixtures = [
      fixture(1, 15),
      fixture(2, 15, { statusCode: 'PST', homeScore: null, awayScore: null }),
      fixture(3, 23),
      fixture(4, 16, { statusCode: 'NS', homeScore: null, awayScore: null }),
      fixture(5, 39),
    ];

    expect(await getPremierLeagueMatchweek(db, 2026, fixtures, 15, 'en')).toMatchObject({
      roundNumber: 15,
      totalMatches: 2,
      ratedMatches: 1,
      ratingLeaders: { G: [{ playerId: 1 }], F: [{ playerId: 2 }] },
    });
    expect(await getPremierLeagueMatchweek(db, 2026, fixtures, 16, 'en')).toMatchObject({
      roundNumber: 23,
      totalMatches: 1,
      ratedMatches: 0,
    });
    expect(onRead.mock.calls.map(([table]) => table)).toEqual([
      fixturePlayerStats,
      fixtureLineups,
      fixtureLineups,
      fixturePlayerStats,
      fixtureLineups,
    ]);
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
    const weekly = await getPremierLeagueMatchweek(
      mockDB(ratings, lineups),
      2026,
      [fixture(1, 15)],
      15,
      'en',
    );
    expect(weekly?.ratedMatches).toBe(1);
    expect(weekly?.eleven?.formation).toBe('4-3-3');
    expect(weekly?.eleven?.goalkeeper).toMatchObject({
      playerId: 1,
      position: 'G',
      shirtNumber: 13,
      kit,
    });
    expect(weekly?.eleven?.defenders).toHaveLength(4);
    expect(weekly?.eleven?.midfielders).toHaveLength(3);
    expect(weekly?.eleven?.forwards.map((entry) => entry.playerId)).toEqual([9, 10, 11]);
    expect(weekly?.ratingLeaders.F.map((entry) => entry.playerId)).toEqual([9, 10, 11]);
  });

  it('keeps confirmed fixture palettes and uses club home colours for other roles', async () => {
    const api = { primary: '#EDAE3C', number: '#000000', border: '#EDAE3C', source: 'api' };
    const correction = {
      primary: '#AA0000',
      number: '#FFFFFF',
      border: '#AA0000',
      source: 'correction',
    };
    const lineups = [
      {
        fixtureId: 1,
        teamId: 41,
        starters: [],
        substitutes: [],
        colors: { goalkeeper: api, player: { ...api, source: 'season' } },
      },
      {
        fixtureId: 1,
        teamId: 42,
        starters: [],
        substitutes: [],
        colors: { goalkeeper: { ...api, source: 'neutral' }, player: correction },
      },
      {
        fixtureId: 2,
        teamId: 41,
        starters: [],
        substitutes: [],
        colors: { player: api },
      },
      {
        fixtureId: 2,
        teamId: 42,
        starters: [],
        substitutes: [],
        colors: {
          goalkeeper: correction,
          player: { primary: '#AA0000', number: '#FFFFFF', border: '#AA0000' },
        },
      },
    ];
    const ratings = [
      rating(1, 41, 1, 'G'),
      rating(1, 41, 2, 'D'),
      rating(1, 42, 3, 'G'),
      rating(1, 42, 4, 'F'),
      rating(2, 41, 5, 'G'),
      rating(2, 41, 6, 'M'),
      rating(2, 42, 7, 'G'),
      rating(2, 42, 8, 'F'),
      rating(3, 41, 9, 'M'),
    ];

    const view = await getPremierLeagueXI(
      mockDB(ratings, lineups),
      2026,
      [fixture(1, 15), fixture(2, 15), fixture(3, 15)],
      15,
      'en',
    );

    const southamptonHome = { primary: '#d71920', source: 'season' };
    const arsenalHome = { primary: '#f00000', number: '#000000', source: 'season' };
    expect(view?.ratingLeaders).toMatchObject({
      G: [
        { playerId: 1, kit: api },
        { playerId: 3, kit: arsenalHome },
        { playerId: 5, kit: southamptonHome },
        { playerId: 7, kit: correction },
      ],
      D: [{ playerId: 2, kit: southamptonHome }],
      M: [
        { playerId: 6, kit: api },
        { playerId: 9, kit: southamptonHome },
      ],
      F: [
        { playerId: 4, kit: correction },
        { playerId: 8, kit: arsenalHome },
      ],
    });
  });

  it('prefers the most observed confirmed home colour in the requested season before older colours', async () => {
    const ratings = [rating(1, 41, 1, 'G'), rating(1, 1999999, 2, 'F')];
    const samples = [
      { teamId: 41, season: 2026, primary: '#ffffff', appearances: 1 },
      { teamId: 41, season: 2026, primary: '#bf1828', appearances: 3 },
      { teamId: 41, season: 2025, primary: '#ea2130', appearances: 10 },
    ];
    const view = await getPremierLeagueXI(
      mockDB(ratings, [], undefined, samples),
      2026,
      [fixture(1, 15, { awayTeamId: 1999999 })],
      15,
      'en',
    );
    expect(view?.ratingLeaders).toMatchObject({
      G: [{ playerId: 1, kit: { primary: '#bf1828', source: 'season' } }],
      F: [{ playerId: 2, kit: null }],
    });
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
    const result = await getPremierLeagueXI(mockDB(rows), 2026, [fixture(1, 15)], 15, 'en');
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
      mockDB(rows.reverse()),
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
      mockDB([...flexible.reverse(), ...fixed]),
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
      mockDB([...flexible.filter((player) => player.playerId !== 11), ...fixed]),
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
    const db = mockDB(ratings, [], onRead);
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
    expect(onRead.mock.calls.map(([table]) => table)).toEqual([
      fixturePlayerStats,
      fixtureLineups,
      fixtureLineups,
    ]);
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
      await getPremierLeagueXI(mockDB(ratings, [], onRead), 2026, schedule, 'season', 'en'),
    ).toEqual({
      ...unavailable,
      ratedMatches: 341,
    });
    expect(
      await getPremierLeagueXI(
        mockDB(twoSidedCoverage(schedule.slice(0, 342)), [], onRead),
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
    const correctedOutfieldKit = { ...kit, source: 'correction' };
    const lineups = [
      {
        fixtureId: appearances[18].id,
        teamId: 41,
        starters: [],
        substitutes: [],
        colors: { goalkeeper: { ...kit, source: 'season' }, player: correctedOutfieldKit },
      },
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
      mockDB(ratings.reverse(), lineups),
      2026,
      schedule,
      'season',
      'en',
    );
    expect(view?.ratedMatches).toBe(342);
    expect(view?.eleven?.goalkeeper).toMatchObject({
      playerId: 1,
      fixtureId: appearances[18].id,
      kit: { primary: '#d71920', source: 'season' },
    });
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
    expect(view?.eleven?.midfielders[0]).toMatchObject({
      fixtureId: appearances[18].id,
      kit: correctedOutfieldKit,
    });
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

describe('shared league matchweek XI', () => {
  it('lists only regular rounds with a complete XI and verified ratings from both clubs', async () => {
    const positions = ['G', 'D', 'D', 'D', 'D', 'M', 'M', 'M', 'F', 'F', 'F'];
    const valid = positions.map((position, index) =>
      rating(1, index % 2 === 0 ? 41 : 42, index + 1, position),
    );
    const oneSide = positions.map((position, index) => rating(3, 41, index + 15, position));
    const playOff = positions.map((position, index) =>
      rating(4, index % 2 === 0 ? 41 : 42, index + 30, position),
    );
    const fixtures = [
      fixture(1, 41),
      fixture(2, 42),
      fixture(3, 40),
      fixture(4, 41, { round: 'Promotion Play-offs - 41' }),
    ];
    const db = mockDB([...valid, ...oneSide, ...playOff]);

    expect(await getLeagueXIOverview(db, 140, 2026, fixtures, 42, 'en')).toMatchObject({
      week: { roundNumber: 41, ratedMatches: 1, totalMatches: 1, eleven: { formation: '4-3-3' } },
      periods: { matchweeks: [41], seasonComplete: false },
    });
    await expect(getLeagueXI(db, 140, 2026, fixtures, 40, 'en')).resolves.toBeNull();
    await expect(getLeagueXI(db, 140, 2026, fixtures, 42, 'en')).resolves.toBeNull();
    await expect(getLeagueXI(db, 140, 2026, fixtures, 'season', 'en')).resolves.toBeNull();
  });

  it('requires at least half of completed matches and two rated fixtures in multi-match rounds', async () => {
    const positions = ['G', 'D', 'D', 'D', 'D', 'M', 'M', 'M', 'F', 'F', 'F'];
    const rated = [1, 2].flatMap((fixtureId) =>
      positions.map((position, index) =>
        rating(fixtureId, index % 2 === 0 ? 41 : 42, index + 1, position),
      ),
    );
    const db = mockDB(rated);
    const completed = [1, 2, 3, 4].map((id) => fixture(id, 10));
    const pending = fixture(5, 10, { statusCode: 'NS', homeScore: null, awayScore: null });

    await expect(getLeagueXI(db, 140, 2026, [completed[0], pending], 10, 'en')).resolves.toBeNull();
    await expect(
      getLeagueXIOverview(db, 140, 2026, [...completed, pending], 10, 'en'),
    ).resolves.toMatchObject({
      week: { roundNumber: 10, ratedMatches: 2, totalMatches: 5 },
      periods: { matchweeks: [10] },
    });
    await expect(
      getLeagueXIOverview(db, 140, 2026, [...completed, fixture(5, 10)], 10, 'en'),
    ).resolves.toBeNull();
    await expect(
      getPremierLeagueXI(db, 2026, [completed[0], pending], 10, 'en'),
    ).resolves.toMatchObject({ ratedMatches: 1, totalMatches: 2 });
  });

  it('defaults to a mostly played matchweek before a future rearranged week', async () => {
    const positions = ['G', 'D', 'D', 'D', 'D', 'M', 'M', 'M', 'F', 'F', 'F'];
    const ratings = [1, 2, 5, 6].flatMap((fixtureId) =>
      positions.map((position, index) =>
        rating(fixtureId, index % 2 === 0 ? 41 : 42, index + 1, position),
      ),
    );
    const fixtures = [
      ...[1, 2, 3, 4].map((id) => fixture(id, 14)),
      ...[5, 6].map((id) => fixture(id, 23)),
      ...[7, 8, 9, 10].map((id) =>
        fixture(id, 23, { statusCode: 'NS', homeScore: null, awayScore: null }),
      ),
    ];

    await expect(
      getLeagueXIOverview(mockDB(ratings), 140, 2026, fixtures, 23, 'en'),
    ).resolves.toMatchObject({
      week: { roundNumber: 14 },
      periods: { matchweeks: [23, 14] },
    });
  });

  it('does not create a Team of the Week from a completed but unrated fixture', async () => {
    await expect(
      getLeagueXIOverview(mockDB(), 200, 2026, [fixture(1, 1)], 1, 'en'),
    ).resolves.toBeNull();
  });
});
