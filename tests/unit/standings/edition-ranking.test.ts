import { describe, expect, it } from 'vitest';
import type { FixtureWithTeams, StandingRow } from '@/lib/db/queries';
import { rankProvisionalStandings, type RankingFixture } from '@/lib/standings/ranking';
import { applyComputedStandings } from '@/lib/standings/compute';
import { overlayLiveStandings } from '@/lib/standings/overlay-live';
import { buildGroups, knockoutPath, rankThirds } from '@/lib/competitions/group-stage';
import { getCompetitionFormat } from '@/lib/competitions/formats';
import { buildCupRounds, cupTieWinner } from '@/lib/competitions/domestic-ties';

function row(
  teamId: number,
  competitionId: number,
  seasonYear: number,
  extra: Partial<StandingRow> = {},
): StandingRow {
  return {
    teamId,
    competitionId,
    seasonYear,
    groupLabel: 'A',
    rank: teamId,
    points: 6,
    played: 3,
    won: 2,
    drawn: 0,
    lost: 1,
    goalsFor: 6,
    goalsAgainst: 4,
    goalDiff: 2,
    form: null,
    description: null,
    team: null,
    ...extra,
  };
}
function game(
  id: number,
  h: number,
  a: number,
  hs: number,
  as: number,
  round = 'Group Stage - 1',
): RankingFixture {
  return {
    id,
    homeTeamId: h,
    awayTeamId: a,
    homeScore: hs,
    awayScore: as,
    round,
    statusCode: 'FT',
  };
}
const ranks = (rows: StandingRow[]) => rows.map((r) => [r.teamId, r.rank, r.rankEnd]);

describe('verified ranking rules', () => {
  it('orders the same tie differently in Qatar 2022 and World Cup 2026', () => {
    const scores = [game(1, 1, 2, 0, 1)];
    const table = (year: number) => [
      row(1, 1, year, { goalDiff: 5 }),
      row(2, 1, year, { goalDiff: 2 }),
    ];
    expect(ranks(rankProvisionalStandings(table(2022), scores))).toEqual([
      [1, 1, 1],
      [2, 2, 2],
    ]);
    expect(ranks(rankProvisionalStandings(table(2026), scores))).toEqual([
      [2, 1, 1],
      [1, 2, 2],
    ]);
  });

  it('reapplies FIFA 2026 head-to-head when a mini-table separates one team', () => {
    const rows = [row(1, 1, 2026), row(2, 1, 2026), row(3, 1, 2026, { goalDiff: 20 })];
    const evidence = [game(1, 1, 2, 1, 0), game(2, 2, 3, 2, 1), game(3, 3, 1, 2, 1)];
    expect(rankProvisionalStandings(rows, evidence).map((r) => r.teamId)).toEqual([3, 1, 2]);
  });

  it('uses both Botola legs for a two-team tie and overall difference for three', () => {
    const table = [row(1, 200, 2026, { goalDiff: 8 }), row(2, 200, 2026)];
    const first = game(1, 2, 1, 2, 0, 'Regular Season - 4');
    const second = game(2, 1, 2, 1, 0, 'Regular Season - 19');
    expect(ranks(rankProvisionalStandings(table, [first]))).toEqual([
      [1, 1, 2],
      [2, 1, 2],
    ]);
    expect(rankProvisionalStandings(table, [first, second]).map((r) => r.teamId)).toEqual([2, 1]);
    expect(
      rankProvisionalStandings(
        [...table, row(3, 200, 2026, { goalDiff: 11 })],
        [first, second],
      ).map((r) => r.teamId),
    ).toEqual([3, 1, 2]);
  });

  it('uses the AFCON head-to-head result before overall goal difference', () => {
    const table = [row(1, 6, 2025, { goalDiff: 8 }), row(2, 6, 2025)];
    expect(rankProvisionalStandings(table, [game(1, 1, 2, 0, 1)]).map((r) => r.teamId)).toEqual([
      2, 1,
    ]);
  });

  it('uses CAF club away goals in a two-team direct tie and ignores a third knockout game', () => {
    const table = [row(1, 12, 2026, { goalDiff: 8 }), row(2, 12, 2026)];
    expect(
      rankProvisionalStandings(table, [
        game(1, 1, 2, 2, 1),
        game(2, 2, 1, 1, 0),
        game(3, 1, 2, 5, 0, 'Final'),
      ]).map((r) => r.teamId),
    ).toEqual([2, 1]);
  });

  it.each([61, 135, 140])(
    'uses direct results at the appropriate stage for league %s',
    (competition) => {
      const table = [row(1, competition, 2025, { goalsFor: 8 }), row(2, competition, 2025)];
      const wins = [
        game(1, 2, 1, 2, 0, 'Regular Season - 1'),
        game(2, 1, 2, 1, 0, 'Regular Season - 20'),
      ];
      expect(rankProvisionalStandings(table, wins).map((r) => r.teamId)).toEqual([2, 1]);
    },
  );

  it('uses UEFA away goals, shares equal live ranks and keeps unknown criteria unresolved', () => {
    const table = [row(1, 2, 2026, { played: 1 }), row(2, 2, 2026, { played: 1 })];
    const noGoals = game(1, 1, 2, 0, 0, 'League Stage - 1');
    const goals = game(1, 1, 2, 1, 1, 'League Stage - 1');
    expect(rankProvisionalStandings(table, [goals]).map((r) => r.teamId)).toEqual([2, 1]);
    expect(ranks(rankProvisionalStandings(table, [noGoals]))).toEqual([
      [1, 1, 2],
      [2, 1, 2],
    ]);
    expect(ranks(rankProvisionalStandings(table, []))).toEqual([
      [1, 1, 2],
      [2, 1, 2],
    ]);
  });
});

describe('stage and archive isolation', () => {
  it('keeps provider rank when covered and omits knockout games from a fallback or overlay', () => {
    const table = [row(1, 1, 2026), row(2, 1, 2026)];
    const final = game(5, 1, 2, 6, 0, 'Final');
    const computed = applyComputedStandings(table, [{ ...final, seasonYear: 2026 }], 2026);
    expect(computed).toEqual(table);
    expect(overlayLiveStandings(table, [{ ...final, statusCode: '2H' }]).rows).toBe(table);
    expect(
      overlayLiveStandings(table, [{ ...game(6, 1, 2, 0, 0), statusCode: '2H', seasonYear: 2022 }])
        .rows,
    ).toBe(table);
  });

  it('keeps a deduction and ignores duplicate finals when rebuilding a lagging group', () => {
    const table = [
      row(1, 1, 2026, { played: 1, won: 1, drawn: 0, points: 2 }),
      row(2, 1, 2026, { played: 1, won: 0, drawn: 0, points: 0 }),
      row(3, 1, 2026, { played: 0, won: 0, drawn: 0, points: 0 }),
    ];
    const f = { ...game(2, 1, 3, 2, 0), seasonYear: 2026 };
    const rebuilt = applyComputedStandings(
      table,
      [{ ...game(1, 1, 2, 1, 0), seasonYear: 2026 }, f, f],
      2026,
    );
    expect(rebuilt[0]).toMatchObject({ teamId: 1, points: 5, played: 2, provisional: true });
  });

  it('withholds an unresolved best-third qualification cut', () => {
    const rows = ['A', 'B', 'C'].map((groupLabel, i) =>
      row(i + 1, 1, 2026, { groupLabel, rank: 3, points: i === 0 ? 5 : 4 }),
    );
    expect(
      rankThirds(buildGroups(rows), 2).map(({ rank, qualifies }) => [rank, qualifies]),
    ).toEqual([
      [1, true],
      [2, false],
      [2, false],
    ]);
  });

  it('keeps Qatar at 16 qualifiers, 2026 at 32, and the archived UWCL league-phase bands', () => {
    expect(knockoutPath([], getCompetitionFormat(1, 2022))[0]).toBe('round-of-16');
    expect(knockoutPath([], getCompetitionFormat(1, 2026))[0]).toBe('round-of-32');
    expect(
      getCompetitionFormat(525, 2025)?.tableRules?.map((band) => [band.from, band.to]),
    ).toEqual([
      [1, 4],
      [5, 12],
      [13, 18],
    ]);
    expect(getCompetitionFormat(2, 2023)?.leaguePhase).toBeUndefined();
  });
});

describe('knockout results', () => {
  const fixture = (
    id: number,
    round: string,
    h: number,
    a: number,
    hs: number,
    as: number,
    pen: [number, number] | null = null,
  ) =>
    ({
      ...game(id, h, a, hs, as, round),
      kickoffAt: new Date(2026, 4, id),
      statusCode: pen ? 'PEN' : 'FT',
      homeScorePen: pen?.[0] ?? null,
      awayScorePen: pen?.[1] ?? null,
    }) as FixtureWithTeams;

  it('keeps one UEFA tie and two dated fixtures, waits for the second leg and uses its shootout', () => {
    const one = fixture(1, 'Semi-finals', 1, 2, 2, 1);
    const two = fixture(8, 'Semi-finals', 2, 1, 1, 0, [3, 4]);
    expect(cupTieWinner(buildCupRounds(2, 2026, [one])[0].ties[0])).toBeNull();
    const [round] = buildCupRounds(2, 2026, [two, one]);
    expect(round.ties).toHaveLength(1);
    expect(round.fixtures.map((f) => f.id)).toEqual([1, 8]);
    expect(cupTieWinner(round.ties[0])).toBe(1);
  });

  it('decides a single UEFA final by shootout and an archived CAF tie by away goals', () => {
    const [final] = buildCupRounds(2, 2026, [fixture(12, 'Final', 1, 2, 1, 1, [3, 4])]);
    expect(final.twoLegged).toBe(false);
    expect(cupTieWinner(final.ties[0])).toBe(2);
    const [caf] = buildCupRounds(12, 2025, [
      fixture(1, 'Final', 1, 2, 2, 1),
      fixture(8, 'Final', 2, 1, 1, 0),
    ]);
    expect(caf.twoLegged).toBe(true);
    expect(cupTieWinner(caf.ties[0])).toBe(2);
  });
});
