import { describe, expect, it } from 'vitest';
import { TEAM_IDS } from '@/lib/constants/canonical-ids';
import { SITE_TZ } from '@/lib/utils/date';
import {
  latestHomeFixtures,
  scoreHomeFixture,
  selectHomeFeatured,
  type HomeRankingContext,
  type HomeRankingFixture,
} from '@/lib/home/ranking';

const siteOffset = new Intl.DateTimeFormat('en-GB', {
  timeZone: SITE_TZ,
  timeZoneName: 'longOffset',
});

function at(day: number, time: string): Date {
  const key = `2026-12-0${day}`;
  const offset = siteOffset
    .formatToParts(new Date(`${key}T12:00:00Z`))
    .find((part) => part.type === 'timeZoneName')
    ?.value.slice(3);
  return new Date(`${key}T${time}:00${offset || 'Z'}`);
}

function match(
  id: number,
  competitionId: number,
  homeTeamId: number | null,
  awayTeamId: number | null,
  kickoffAt: Date | null,
  changes: Partial<HomeRankingFixture> = {},
): HomeRankingFixture {
  return {
    id,
    competitionId,
    seasonYear: 2026,
    homeTeamId,
    awayTeamId,
    kickoffAt,
    statusCode: 'NS',
    round: null,
    ...changes,
  };
}

function table(home: number, away: number, played = 12): HomeRankingContext {
  return {
    table: { gamesPerTeam: 38, home: { rank: home, played }, away: { rank: away, played } },
  };
}

const realMadrid = match(1, 140, 548, 541, at(2, '18:00'), { statusCode: '1H' });
const chelsea = match(2, 39, 49, 52, at(2, '19:30'));
const barcelona = match(3, 140, 529, 530, at(2, '20:30'));
const city = match(4, 39, 50, 63, at(2, '19:30'));
const arsenal = match(5, 39, 55, 42, at(2, '20:15'));
const morocco = match(6, 587, 12502, 21302, at(3, '15:00'), { round: 'Round of 16' });
const hilal = match(7, 307, 2932, 80000, at(3, '17:30'));
const spurs = match(8, 39, 47, 36, at(3, '20:00'));
const contexts = new Map([
  [barcelona.id, table(1, 4)],
  [city.id, table(2, 13)],
  [arsenal.id, table(13, 1)],
  [hilal.id, table(1, 10)],
]);

const playing = (fixture: HomeRankingFixture, statusCode = '1H') => ({ ...fixture, statusCode });
const completed = (fixture: HomeRankingFixture) => ({
  ...fixture,
  statusCode: 'FT',
  homeScore: 1,
  awayScore: 0,
});

describe('Morocco homepage ranking v1', () => {
  it('scores the worked fixtures from explicit team, competition and table facts', () => {
    expect(scoreHomeFixture(barcelona, contexts.get(barcelona.id))).toMatchObject({
      base: 34,
      local: 0,
      teams: 13,
      stage: 0,
      stakes: 8,
      raw: 55,
    });
    expect(scoreHomeFixture(chelsea).raw).toBe(41);
    expect(scoreHomeFixture(city, contexts.get(city.id)).raw).toBe(48);
    expect(scoreHomeFixture(arsenal, contexts.get(arsenal.id)).raw).toBe(48);
    expect(scoreHomeFixture(morocco)).toMatchObject({
      base: 20,
      local: 22,
      teams: 4,
      stage: 5,
      raw: 51,
    });
    expect(scoreHomeFixture(hilal, contexts.get(hilal.id)).raw).toBe(40);
    expect(scoreHomeFixture(spurs).raw).toBe(41);
    expect(scoreHomeFixture(barcelona, table(1, 4, 7)).stakes).toBe(0);
  });

  it('selects the 18:05 headline slate in chronological display order', () => {
    const fixtures = [realMadrid, barcelona, city, arsenal, morocco, hilal, spurs];
    const options = { now: at(2, '18:05').getTime(), contexts };
    const picks = selectHomeFeatured(fixtures, options);
    expect(picks.hero?.fixture.id).toBe(realMadrid.id);
    expect(picks.upcoming.map(({ fixture, adjustedScore }) => [fixture.id, adjustedScore])).toEqual(
      [
        [city.id, 48],
        [arsenal.id, 44],
        [barcelona.id, 55],
      ],
    );
    expect(selectHomeFeatured([...fixtures].reverse().concat(city, realMadrid), options)).toEqual(
      picks,
    );
  });

  it.each([arsenal.id, chelsea.id])(
    'promotes confirmed Barcelona kickoff over incumbent %s and fills the next day',
    (incumbentId) => {
      const routineThursday = match(9, 200, 80001, 80002, at(3, '13:00'));
      const fridayHeadliner = match(10, 39, 40, 42, at(4, '14:00'));
      const fixtures = [
        completed(realMadrid),
        playing(chelsea),
        playing(arsenal),
        playing(barcelona),
        routineThursday,
        morocco,
        hilal,
        spurs,
        fridayHeadliner,
      ];
      const picks = selectHomeFeatured(fixtures, {
        now: at(2, '20:31').getTime(),
        incumbentId,
        contexts,
      });
      expect(picks.hero?.fixture.id).toBe(barcelona.id);
      expect(picks.upcoming.map(({ fixture }) => fixture.id)).toEqual([
        morocco.id,
        hilal.id,
        spurs.id,
      ]);
    },
  );

  it('promotes Morocco U17 at confirmed kickoff and applies exact age-category ratings', () => {
    const routine = match(9, 39, 80001, 80002, at(3, '15:00'), { statusCode: 'HT' });
    const picks = selectHomeFeatured([routine, playing(morocco)], {
      now: at(3, '15:01').getTime(),
    });
    expect(picks.hero?.fixture.id).toBe(morocco.id);
    expect(picks.upcoming).toEqual([]);
    expect(scoreHomeFixture({ ...morocco, competitionId: 10 })).toMatchObject({
      local: 5,
      teams: 4,
      stage: 0,
    });
    expect(scoreHomeFixture({ ...morocco, awayTeamId: 12520 })).toMatchObject({
      local: 0,
      teams: 6,
      raw: 31,
    });
    const storedYouth = {
      countryCode: 'MA',
      isNational: true,
      ageGroup: 20,
      nationalCategory: 'women',
    } as const;
    expect(scoreHomeFixture({ ...morocco, awayTeamId: 99990, awayTeam: storedYouth }).local).toBe(
      22,
    );
    expect(
      scoreHomeFixture({
        ...morocco,
        awayTeamId: 99990,
        awayTeam: { countryCode: 'MA', isNational: true },
      }).local,
    ).toBe(0);
  });

  it('uses curated rivalries and title flags, with protected finals ahead of ordinary live games', () => {
    const derby = match(11, 200, TEAM_IDS.RAJA, TEAM_IDS.WYDAD, at(2, '18:00'), {
      statusCode: '1H',
    });
    const routine = { ...derby, id: 12, homeTeamId: 80001, awayTeamId: 80002 };
    const cafFinal = match(13, 20, 795, 80003, at(2, '18:00'), {
      statusCode: 'HT',
      round: 'Final',
      homeTeam: { countryCode: 'MA', isNational: false },
    });
    const worldFinal = match(14, 1, 6, 26, at(2, '19:30'), { statusCode: 'ET', round: 'Final' });
    const youthFriendly = {
      ...morocco,
      kickoffAt: at(2, '19:30'),
      competitionId: 10,
      statusCode: '1H',
    };
    expect(scoreHomeFixture(derby)).toMatchObject({ teams: 15, stage: 0, stakes: 14, raw: 62 });
    expect(scoreHomeFixture(routine, { verifiedStakes: 'clinch' })).toMatchObject({
      stakes: 16,
      raw: 49,
    });
    expect(scoreHomeFixture(cafFinal)).toMatchObject({ local: 12, priority: 1 });
    expect(scoreHomeFixture(worldFinal).priority).toBe(2);
    expect(scoreHomeFixture({ ...worldFinal, round: 'Group A - 1' }).priority).toBe(0);
    const options = { now: at(2, '20:31').getTime(), contexts };
    expect(selectHomeFeatured([routine, playing(barcelona)], options).hero?.fixture.id).toBe(
      barcelona.id,
    );
    expect(selectHomeFeatured([derby, playing(barcelona)], options).hero?.fixture.id).toBe(
      derby.id,
    );
    expect(
      selectHomeFeatured([derby, cafFinal], { ...options, incumbentId: derby.id }).hero?.fixture.id,
    ).toBe(cafFinal.id);
    expect(
      selectHomeFeatured([derby, youthFriendly, worldFinal], { ...options, incumbentId: derby.id })
        .hero?.fixture.id,
    ).toBe(worldFinal.id);
  });

  it('requires a five-point live lead and uses the shared pre-match score until a correction', () => {
    const incumbent = playing(chelsea, 'HT'); // 41
    const fourAhead = match(9, 39, 42, 49, at(2, '19:35'), { statusCode: '2H' }); // 45
    const fiveAhead = match(10, 39, 42, 80001, at(2, '19:40'), { statusCode: 'P' }); // 46 with table
    const now = at(2, '20:25').getTime();
    expect(scoreHomeFixture(fourAhead).raw).toBe(45);
    expect(
      selectHomeFeatured([incumbent, fourAhead], { now, incumbentId: incumbent.id }).hero?.fixture
        .id,
    ).toBe(incumbent.id);
    expect(selectHomeFeatured([incumbent, fourAhead], { now }).hero?.fixture.id).toBe(fourAhead.id);
    const contexts = new Map([[fiveAhead.id, table(1, 10)]]);
    expect(scoreHomeFixture(fiveAhead, contexts.get(fiveAhead.id)).raw).toBe(46);
    expect(
      selectHomeFeatured([incumbent, fiveAhead], { now, incumbentId: incumbent.id, contexts }).hero
        ?.fixture.id,
    ).toBe(fiveAhead.id);
    const frozenScores = new Map([[fiveAhead.id, scoreHomeFixture(fiveAhead)]]);
    expect(
      selectHomeFeatured([incumbent, { ...fiveAhead, minute: 89, homeScore: 4 }], {
        now,
        incumbentId: incumbent.id,
        contexts,
        frozenScores,
      }).hero?.fixture.id,
    ).toBe(incumbent.id);
  });

  it('applies edition stages, two legs and aggregate, ignoring league championship-round labels', () => {
    const cafFinal = match(19, 20, 795, 80000, at(2, '18:00'), { round: 'Final' });
    expect(scoreHomeFixture(cafFinal, { leg: 1 }).stage).toBe(19);
    expect(scoreHomeFixture(cafFinal, { leg: 2, aggregateGoalDifference: 1 }).stage).toBe(26);
    expect(scoreHomeFixture(cafFinal, { leg: 2, aggregateGoalDifference: null }).stage).toBe(24);
    expect(scoreHomeFixture({ ...cafFinal, round: 'Quarter-finals' }).stage).toBe(10);
    expect(scoreHomeFixture({ ...cafFinal, round: 'Preliminary Round' })).toMatchObject({
      base: 16,
      stage: 0,
    });
    expect(
      scoreHomeFixture({ ...cafFinal, competitionId: 1, round: '3rd place final' }).stage,
    ).toBe(2);
    expect(
      scoreHomeFixture({ ...cafFinal, competitionId: 1, round: '1st Qualifying Round' }),
    ).toMatchObject({ base: 26, stage: 0, priority: 0 });
    expect(scoreHomeFixture({ ...cafFinal, competitionId: 29, round: 'Play-offs' })).toMatchObject({
      base: 26,
      stage: 4,
    });
    expect(
      scoreHomeFixture({ ...cafFinal, competitionId: 32, round: 'Play-offs - Final' }),
    ).toMatchObject({
      base: 26,
      stage: 10,
    });
    expect(
      scoreHomeFixture({ ...cafFinal, competitionId: 32, round: 'Play-offs - Semi-finals' }).stage,
    ).toBe(4);
    expect(scoreHomeFixture({ ...cafFinal, competitionId: 2, round: 'Play-offs' })).toMatchObject({
      base: 16,
      stage: 4,
    });
    expect(scoreHomeFixture({ ...cafFinal, competitionId: 528 })).toMatchObject({
      base: 18,
      stage: 4,
    });
    expect(scoreHomeFixture({ ...cafFinal, competitionId: 538 }).stage).toBe(16);
    expect(scoreHomeFixture({ ...barcelona, round: 'Championship Round - Final' }).stage).toBe(0);
    expect(scoreHomeFixture({ ...barcelona, round: 'Promotion Play-offs - Final' }).stage).toBe(24);
  });

  it('uses confirmed revisions for reschedules and suppresses stale or invalid candidates', () => {
    const now = at(2, '20:45').getTime();
    const staleSchedule = { ...barcelona, liveRevision: 2 };
    const correction = { ...barcelona, liveRevision: 3, kickoffAt: at(2, '21:30') };
    const postponement = { ...correction, statusCode: 'PST', liveRevision: 4 };
    expect(latestHomeFixtures([staleSchedule, correction])).toEqual([correction]);
    expect(latestHomeFixtures([correction, staleSchedule])).toEqual([correction]);
    expect(selectHomeFeatured([staleSchedule], { now }).hero).toBeNull();
    expect(selectHomeFeatured([correction, staleSchedule], { now }).hero?.fixture).toEqual(
      correction,
    );
    expect(selectHomeFeatured([staleSchedule, postponement, correction], { now }).hero).toBeNull();
    expect(
      selectHomeFeatured([{ ...playing(barcelona), awaitingUpdate: true }], { now }).hero,
    ).toBeNull();
    for (const statusCode of ['TBD', 'CANC', 'ABD', 'SUSP', 'INT', 'WO', 'AWD']) {
      expect(
        selectHomeFeatured([{ ...correction, statusCode, homeScore: 1, awayScore: 0 }], { now })
          .hero,
      ).toBeNull();
    }
    expect(selectHomeFeatured([{ ...correction, kickoffAt: null }], { now }).hero).toBeNull();
    expect(
      selectHomeFeatured([{ ...correction, liveRevision: 2, awayTeamId: null }, correction], {
        now,
      }).hero?.fixture.awayTeamId,
    ).toBe(correction.awayTeamId);
  });

  it('carries confirmed live through Casablanca midnight, then falls back to the next populated day', () => {
    const night = playing({ ...chelsea, kickoffAt: at(2, '23:00') });
    const next = { ...barcelona, kickoffAt: at(4, '18:00') };
    const later = { ...morocco, kickoffAt: at(5, '18:00') };
    const now = at(3, '00:05').getTime();
    expect(
      selectHomeFeatured([night, later, next], { now, incumbentId: night.id }).hero?.fixture.id,
    ).toBe(night.id);
    expect(
      selectHomeFeatured([completed(night), later, next], { now, incumbentId: night.id }).hero
        ?.fixture.id,
    ).toBe(next.id);
  });

  it('preserves a strong finished result and leaves weak upcoming slots empty', () => {
    const now = at(2, '21:00').getTime();
    const quietToday = match(9, 200, 80001, 80002, at(2, '22:15'));
    const result = selectHomeFeatured(
      [completed(chelsea), completed(barcelona), quietToday, morocco],
      { now, contexts },
    );
    expect(result.hero?.fixture.id).toBe(barcelona.id);
    expect(result.upcoming.map(({ fixture }) => fixture.id)).toEqual([morocco.id]);
    expect(selectHomeFeatured([quietToday], { now }).hero?.fixture.id).toBe(quietToday.id);
    expect(
      selectHomeFeatured(
        [playing(realMadrid), { ...barcelona, competitionId: 1, round: 'Final' }],
        {
          now: at(2, '18:05').getTime(),
        },
      ).upcoming.map(({ fixture }) => fixture.id),
    ).toEqual([barcelona.id]);
  });
});
