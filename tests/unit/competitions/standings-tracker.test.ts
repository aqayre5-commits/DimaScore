import { describe, expect, it } from 'vitest';
import {
  buildStandingsTrackerEdition,
  trackerRoundNumber,
  type TrackerFixture,
} from '@/lib/competitions/standings-tracker';
import {
  datedTrackerAdjustments,
  trackerSeasonRounds,
  trackerTeamCount,
} from '@/lib/competitions/standings-tracker-policy';
import { PREMIER_LEAGUE_ID } from '@/lib/competitions/premier-league-featured';

const teams = [
  { id: 1, name: 'Alpha', logo: null },
  { id: 2, name: 'Beta', logo: null },
  { id: 3, name: 'Gamma', logo: null },
  { id: 4, name: 'Delta', logo: null },
];

function game(
  id: number,
  roundNumber: number,
  day: string,
  homeTeamId: number,
  awayTeamId: number,
  homeScore: number,
  awayScore: number,
  status = 'FT',
): TrackerFixture {
  return {
    id,
    roundNumber,
    day,
    kickoffAt: day + 'T15:00:00Z',
    href: '/match/' + id,
    status,
    homeTeamId,
    awayTeamId,
    homeScore,
    awayScore,
  };
}

describe('Standings tracker', () => {
  it('applies a postponed result once when it was played, and a deduction on its dated cutoff', () => {
    const replay = game(3, 1, '2025-03-11', 3, 4, 1, 1);
    const edition = buildStandingsTrackerEdition({
      competitionId: PREMIER_LEAGUE_ID,
      seasonYear: 2024,
      teams,
      today: '2025-03-22',
      adjustments: [{ teamId: 4, effectiveDate: '2025-03-10', points: -2 }],
      fixtures: [
        game(1, 1, '2025-03-01', 1, 2, 1, 0),
        game(2, 2, '2025-03-08', 2, 4, 1, 0),
        replay,
        replay,
        game(4, 3, '2025-03-15', 4, 1, 2, 0),
        game(5, 4, '2025-03-22', 1, 3, 3, 0, '2H'),
      ],
    });
    expect(edition.weeks.map((w) => [w.number, w.results.map((g) => g.id)])).toEqual([
      [1, [1]],
      [2, [2]],
      [3, [3, 4]],
    ]);
    const points = edition.weeks.map((w) => w.rows.find((r) => r.teamId === 4)?.points);
    expect(points).toEqual([0, 0, 2]);
    const unchanged = edition.weeks[0].rows.find((r) => r.teamId === 3);
    expect(unchanged).toMatchObject({ played: 0, previousRank: null });
    expect(edition.weeks[1].rows.find((r) => r.teamId === 3)?.previousRank).toBe(unchanged?.rank);
  });

  it('keeps the entirely postponed Premier League matchweek as a dated observation', () => {
    const data = {
      seasonYear: 2022,
      teams,
      today: '2022-10-06',
      fixtures: [
        game(1, 6, '2022-09-03', 1, 2, 0, 0),
        game(2, 8, '2022-09-17', 2, 3, 1, 0),
        game(3, 7, '2022-10-01', 3, 4, 2, 1),
        game(4, 9, '2022-10-02', 1, 4, 3, 0),
      ],
    };
    const edition = buildStandingsTrackerEdition({ competitionId: PREMIER_LEAGUE_ID, ...data });
    expect(edition.weeks.map((w) => [w.number, w.results.map((g) => g.id)])).toEqual([
      [6, [1]],
      [7, []],
      [8, [2]],
      [9, [3, 4]],
    ]);
    expect(edition.weeks[1].cutoff).toBe('2022-09-12');
    expect(edition.weeks[1].rows.every((r) => r.rank === r.previousRank)).toBe(true);
    const other = buildStandingsTrackerEdition({ competitionId: 140, ...data });
    expect(other.weeks.some(({ cutoff }) => cutoff === '2022-09-12')).toBe(false);
  });

  it('marks the bottom three Premier League positions for relegation', () => {
    const clubs = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1,
      name: String(i + 1).padStart(2, '0'),
      logo: null,
    }));
    const edition = buildStandingsTrackerEdition({
      competitionId: PREMIER_LEAGUE_ID,
      seasonYear: 2024,
      teams: clubs,
      today: '2024-08-19',
      fixtures: [game(1, 1, '2024-08-18', 1, 2, 0, 0)],
    });
    expect(
      edition.weeks[0].rows.filter((row) => row.zone).map(({ rank, zone }) => [rank, zone]),
    ).toEqual([
      [18, 'relegation'],
      [19, 'relegation'],
      [20, 'relegation'],
    ]);
    expect(trackerRoundNumber('Relegation Play-off', 35)).toBeNull();
    expect(trackerRoundNumber('Regular Season - 34', null)).toBe(34);
    expect(trackerRoundNumber('Regular Season - 34', 33)).toBeNull();

    const other = buildStandingsTrackerEdition({
      competitionId: 140,
      seasonYear: 2024,
      teams: clubs,
      today: '2024-08-19',
      fixtures: [game(1, 1, '2024-08-18', 1, 2, 0, 0)],
    });
    expect(other.weeks[0].rows.some((row) => row.zone)).toBe(false);
  });

  it('uses verified league-specific tie-breaks in the weekly snapshots', () => {
    const data = {
      seasonYear: 2025,
      teams,
      today: '2025-08-22',
      fixtures: [
        game(1, 1, '2025-08-01', 1, 2, 1, 0),
        game(2, 2, '2025-08-08', 2, 1, 2, 0),
        game(3, 3, '2025-08-15', 1, 3, 10, 0),
        game(4, 3, '2025-08-15', 2, 4, 1, 0),
      ],
    };
    const spanish = buildStandingsTrackerEdition({ competitionId: 140, ...data });
    const english = buildStandingsTrackerEdition({ competitionId: PREMIER_LEAGUE_ID, ...data });
    expect(
      spanish.weeks
        .at(-1)
        ?.rows.slice(0, 2)
        .map(({ teamId }) => teamId),
    ).toEqual([2, 1]);
    expect(
      english.weeks
        .at(-1)
        ?.rows.slice(0, 2)
        .map(({ teamId }) => teamId),
    ).toEqual([1, 2]);
    expect(trackerTeamCount(2, 2025)).toBeNull();
    expect(trackerTeamCount(135, 2024)).toBeNull();
    expect(trackerTeamCount(135, 2026)).toBe(20);
    expect(trackerTeamCount(135, 2025)).toBe(20);
    expect(trackerTeamCount(61, 2026)).toBe(18);
  });

  it('charts completed matchweeks before the remaining schedule is published', () => {
    const edition = buildStandingsTrackerEdition({
      competitionId: 233,
      seasonYear: 2026,
      teams,
      today: '2026-09-03',
      lastCompleteRound: 1,
      fixtures: [
        game(1, 1, '2026-08-27', 1, 2, 1, 0),
        game(2, 1, '2026-08-28', 3, 4, 1, 0),
        game(3, 2, '2026-09-02', 1, 3, 1, 0),
      ],
    });
    expect(edition.weeks.map(({ number }) => number)).toEqual([1]);
    expect(edition.weeks[0].rows.map(({ rank }) => rank)).toEqual([1, 2, 3, 4]);
    expect(trackerTeamCount(233, 2026)).toBe(20);
    expect(trackerSeasonRounds(233, 20)).toBe(19);
    expect(trackerSeasonRounds(202, 16)).toBe(30);
    expect(datedTrackerAdjustments(44, 2026)).toEqual([
      { teamId: 15409, effectiveDate: '2026-11-24', points: -3 },
    ]);
  });

  it('accounts for odd-team byes and ranks late results in Egypt’s final regular-phase cutoff', () => {
    expect(trackerTeamCount(233, 2023)).toBeNull();
    expect(trackerTeamCount(233, 2024)).toBe(18);
    expect(trackerSeasonRounds(233, 18)).toBe(17);
    expect(trackerTeamCount(233, 2025)).toBe(21);
    expect(trackerSeasonRounds(233, 21)).toBe(21);
    const edition = buildStandingsTrackerEdition({
      competitionId: 233,
      seasonYear: 2025,
      teams,
      today: '2026-03-20',
      fixtures: [
        game(1, 1, '2026-03-01', 2, 3, 1, 2),
        game(4, 1, '2026-03-01', 1, 4, 1, 0),
        game(2, 2, '2026-03-11', 1, 3, 2, 1),
        game(5, 2, '2026-03-04', 4, 2, 1, 0),
        game(3, 3, '2026-03-07', 2, 1, 2, 1),
        game(6, 3, '2026-03-07', 3, 4, 1, 0),
      ],
    });
    expect(edition.weeks.at(-1)).toMatchObject({
      number: 3,
      cutoff: '2026-03-11',
      results: [{ id: 3 }, { id: 6 }, { id: 2 }],
      rows: [
        { teamId: 3, rank: 1, played: 3, points: 6 },
        { teamId: 1, rank: 2, played: 3, points: 6 },
        { teamId: 2, rank: 3, played: 3, points: 3 },
        { teamId: 4, rank: 4, played: 3, points: 3 },
      ],
    });
  });

  it('uses later recorded results after an interrupted match without scoring the interruption', () => {
    const edition = buildStandingsTrackerEdition({
      competitionId: 140,
      seasonYear: 2026,
      teams,
      today: '2026-09-01',
      fixtures: [game(1, 1, '2026-08-29', 1, 2, 0, 0, 'INT'), game(2, 2, '2026-09-01', 3, 4, 1, 0)],
    });
    expect(edition.weeks.map(({ results }) => results.map(({ id }) => id))).toEqual([[2]]);
    expect(edition.weeks[0].rows.find(({ teamId }) => teamId === 1)?.played).toBe(0);
  });
});
