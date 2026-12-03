import { describe, expect, it } from 'vitest';
import { getPremierLeagueMatchweek } from '@/lib/db/queries/premier-league-matchweek';
import type { FixtureWithTeams } from '@/lib/db/queries';
import { fixtureLineups, fixturePlayerStats, fixtures } from '@/lib/db/schema';

type MatchweekDB = Parameters<typeof getPremierLeagueMatchweek>[0];

function mockDB(events: unknown[] = [], ratings: unknown[] = [], lineups: unknown[] = []) {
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
          where: () => Promise.resolve(data.get(table)),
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
});
