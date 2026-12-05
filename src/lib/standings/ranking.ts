import type { StandingRow } from '@/lib/db/queries';
import { parseRoundNumber } from '@/lib/ingestion/round';
import { SCORED_STATUSES_ARRAY } from '@/lib/match-status';

export interface RankingFixture {
  id?: number;
  round?: string | null;
  homeTeamId: number | null;
  awayTeamId: number | null;
  homeScore: number | null;
  awayScore: number | null;
  statusCode: string;
}

type Policy =
  | 'fifa2022'
  | 'fifa2026'
  | 'caf'
  | 'cafClubs'
  | 'frmf'
  | 'uefaLeague'
  | 'premier'
  | 'ligue1'
  | 'serieA'
  | 'bundesliga'
  | 'laliga'
  | 'tunisiaLigue1';
type Row = StandingRow & { teamId: number };
type Criterion = (row: Row) => number | null;

export function rankingPolicy(competitionId?: number, edition?: number): Policy | null {
  if (edition == null) return null;
  if (competitionId === 1 && (edition === 2022 || edition === 2026))
    return edition === 2022 ? 'fifa2022' : 'fifa2026';
  if (competitionId === 6 && [2021, 2023, 2025].includes(edition)) return 'caf';
  // CAF's 2026 WAFCON format is confirmed separately. The published group tiebreak
  // regulation explicitly describes the 12-team format used by the 2024 edition.
  if (competitionId === 922 && [2022, 2024].includes(edition)) return 'caf';
  if ([12, 20].includes(competitionId ?? 0) && edition >= 2024) return 'cafClubs';
  if ([200, 201].includes(competitionId ?? 0) && edition >= 2024) return 'frmf';
  if (
    ([2, 3, 848].includes(competitionId ?? 0) && edition >= 2024) ||
    (competitionId === 525 && edition >= 2025)
  )
    return 'uefaLeague';
  if (competitionId === 39 && [2025, 2026].includes(edition)) return 'premier';
  if (competitionId === 61 && [2025, 2026].includes(edition)) return 'ligue1';
  if (competitionId === 135 && [2025, 2026].includes(edition)) return 'serieA';
  if (competitionId === 78 && [2024, 2025, 2026].includes(edition)) return 'bundesliga';
  if (competitionId === 140 && [2024, 2025, 2026].includes(edition)) return 'laliga';
  if (competitionId === 202 && edition >= 2025) return 'tunisiaLigue1';
  return null;
}

export function isStandingsFixture(
  competitionId: number | undefined,
  edition: number | undefined,
  round?: string | null,
) {
  // Older callers without competition metadata are already scoped. Edition-aware callers
  // require a known table-stage label for competitions that also play knockout rounds.
  if (round === undefined) return true;
  const policy = rankingPolicy(competitionId, edition);
  if (policy === 'uefaLeague')
    return /^(?:league[ -](?:phase|stage)|regular season)(?:\b|$)/i.test(round ?? '');
  if (
    policy &&
    ['frmf', 'premier', 'ligue1', 'serieA', 'bundesliga', 'laliga', 'tunisiaLigue1'].includes(
      policy,
    )
  )
    return /^(?:regular season|league(?: -|$))/i.test(round ?? '');
  if (policy || [1, 2, 3, 4, 6, 12, 20, 525, 848, 922].includes(competitionId ?? 0))
    return /^groups?\b/i.test(round ?? '');
  if (/\bgroup\b/i.test(round ?? '')) return true;
  return !/qualif|prelim|knock|play-?off|final|round of|third.place|3rd.place/i.test(round ?? '');
}

const scored = new Set<string>(SCORED_STATUSES_ARRAY);
const gd: Criterion = (r) =>
  r.goalDiff ?? (r.goalsFor != null && r.goalsAgainst != null ? r.goalsFor - r.goalsAgainst : null);
const gf: Criterion = (r) => r.goalsFor;
const wins: Criterion = (r) => r.won;
const overall = [gd, gf];

function partition(rows: Row[], criteria: Criterion[], rest: (rows: Row[]) => Row[][]): Row[][] {
  if (rows.length < 2) return [rows];
  const [criterion, ...remaining] = criteria;
  if (!criterion) return rest(rows);
  const groups = new Map<number, Row[]>();
  for (const row of rows) {
    const value = criterion(row);
    // An unknown earlier criterion cannot be bypassed by a later one.
    if (value == null) return [rows];
    const group = groups.get(value) ?? [];
    group.push(row);
    groups.set(value, group);
  }
  return [...groups]
    .sort(([a], [b]) => b - a)
    .flatMap(([, tied]) => partition(tied, remaining, rest));
}

function miniTable(
  rows: Row[],
  fixtures: RankingFixture[],
  legs: number,
  requireHomeAndAway = false,
) {
  const ids = new Set(rows.map((r) => r.teamId));
  const results = fixtures.filter(
    (f) =>
      f.homeTeamId != null &&
      f.awayTeamId != null &&
      ids.has(f.homeTeamId) &&
      ids.has(f.awayTeamId),
  );
  const pairs = new Map<string, number>();
  for (const f of results) {
    const pair = [f.homeTeamId!, f.awayTeamId!].sort((a, b) => a - b).join(':');
    pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
  }
  if (
    pairs.size !== (rows.length * (rows.length - 1)) / 2 ||
    [...pairs.values()].some((count) => count !== legs) ||
    (requireHomeAndAway &&
      new Set(results.map((f) => `${f.homeTeamId}:${f.awayTeamId}`)).size !== results.length)
  )
    return null;

  const stats = new Map(rows.map((r) => [r.teamId, { points: 0, diff: 0, goals: 0, away: 0 }]));
  for (const f of results) {
    const home = stats.get(f.homeTeamId!)!;
    const away = stats.get(f.awayTeamId!)!;
    const h = f.homeScore!;
    const a = f.awayScore!;
    home.points += h > a ? 3 : h === a ? 1 : 0;
    away.points += a > h ? 3 : h === a ? 1 : 0;
    home.diff += h - a;
    away.diff += a - h;
    home.goals += h;
    away.goals += a;
    away.away += a;
  }
  return stats;
}

function byHeadToHead(
  rows: Row[],
  fixtures: RankingFixture[],
  legs: number,
  keys: ('points' | 'diff' | 'goals' | 'away')[],
  fallback: (tied: Row[]) => Row[][],
  reapply: 'none' | 'two' | 'any' = 'none',
  incomplete: (tied: Row[]) => Row[][] = (tied) => [tied],
): Row[][] {
  const mini = miniTable(rows, fixtures, legs);
  if (!mini) return incomplete(rows);
  return partition(
    rows,
    keys.map((key) => (r) => mini.get(r.teamId)![key]),
    (tied) => {
      if (
        tied.length < rows.length &&
        (reapply === 'any' || (reapply === 'two' && tied.length === 2))
      ) {
        return byHeadToHead(tied, fixtures, legs, keys, fallback, reapply, incomplete);
      }
      return fallback(tied);
    },
  );
}

function uefaCriteria(rows: Row[], fixtures: RankingFixture[], matchdays: number): Criterion[] {
  const byTeam = new Map(
    rows.map((r) => [
      r.teamId,
      { played: 0, awayGoals: 0, awayWins: 0, opponents: new Set<number>() },
    ]),
  );
  const table = new Map(rows.map((r) => [r.teamId, r]));
  for (const f of fixtures) {
    const home = byTeam.get(f.homeTeamId!);
    const away = byTeam.get(f.awayTeamId!);
    if (!home || !away) continue;
    home.played++;
    away.played++;
    home.opponents.add(f.awayTeamId!);
    away.opponents.add(f.homeTeamId!);
    away.awayGoals += f.awayScore!;
    away.awayWins += Number(f.awayScore! > f.homeScore!);
  }
  const known = (r: Row) => {
    const record = byTeam.get(r.teamId)!;
    return record.played === r.played && record.opponents.size === record.played ? record : null;
  };
  const opponentSum =
    (criterion: Criterion): Criterion =>
    (r) => {
      const record = known(r);
      if (!record) return null;
      let total = 0;
      for (const id of record.opponents) {
        const opponent = table.get(id);
        if (!opponent || !known(opponent) || opponent.played !== matchdays) return null;
        const value = criterion(opponent);
        if (value == null) return null;
        total += value;
      }
      return total;
    };
  const during: Criterion[] = [
    gd,
    gf,
    (r) => known(r)?.awayGoals ?? null,
    wins,
    (r) => known(r)?.awayWins ?? null,
  ];
  return rows.every((r) => r.played >= matchdays)
    ? [...during, opponentSum((r) => r.points), opponentSum(gd), opponentSum(gf)]
    : during;
}

function tunisiaFirstLegCriteria(rows: Row[], fixtures: RankingFixture[]): Criterion[] {
  // FTF July 2025 regulations, Art. 33: one 16-club league, home and away.
  const matchdays = 15;
  const records = new Map(
    rows.map(({ teamId }) => [
      teamId,
      { played: 0, rounds: new Set<number>(), opponents: new Set<number>(), diff: 0, goals: 0 },
    ]),
  );
  for (const fixture of fixtures) {
    const round = fixture.round && parseRoundNumber(fixture.round);
    if (typeof round !== 'number' || round < 1 || round > matchdays) continue;
    const home = records.get(fixture.homeTeamId!);
    const away = records.get(fixture.awayTeamId!);
    if (!home || !away) continue;
    const homeGoals = fixture.homeScore!;
    const awayGoals = fixture.awayScore!;
    home.played++;
    away.played++;
    home.rounds.add(round);
    away.rounds.add(round);
    home.opponents.add(fixture.awayTeamId!);
    away.opponents.add(fixture.homeTeamId!);
    home.diff += homeGoals - awayGoals;
    away.diff += awayGoals - homeGoals;
    home.goals += homeGoals;
    away.goals += awayGoals;
  }
  return (['diff', 'goals'] as const).map((key) => (row) => {
    const record = records.get(row.teamId);
    return record &&
      record.played === matchdays &&
      record.rounds.size === matchdays &&
      record.opponents.size === matchdays
      ? record[key]
      : null;
  });
}

export function rankProvisionalStandings(
  rows: StandingRow[],
  observations: Iterable<RankingFixture>,
  { keepProviderTieBreaks = false } = {},
): StandingRow[] {
  const teams = rows.filter((row): row is Row => row.teamId != null);
  const { competitionId, seasonYear } = teams[0] ?? {};
  const policy = rankingPolicy(competitionId, seasonYear);
  const history = [...teams.flatMap((r) => r.rankingHistory ?? []), ...observations];
  const fixtures = [...new Map(history.map((f, i) => [f.id ?? -(i + 1), f])).values()].filter(
    (f) =>
      f.homeTeamId !== f.awayTeamId &&
      f.homeScore != null &&
      f.awayScore != null &&
      isStandingsFixture(competitionId, seasonYear, f.round),
  );
  const unresolved = (tied: Row[]) => [tied];
  const mini = ['points', 'diff', 'goals'] as const;
  const totals = (tied: Row[]) => partition(tied, overall, unresolved);
  const uefa =
    policy === 'uefaLeague'
      ? uefaCriteria(teams, fixtures, competitionId === 848 || competitionId === 525 ? 6 : 8)
      : [];
  const awayTotal =
    (type: 'goals' | 'wins'): Criterion =>
    (r) => {
      const results = fixtures.filter(
        (f) => f.homeTeamId === r.teamId || f.awayTeamId === r.teamId,
      );
      if (results.length !== r.played) return null;
      return results.reduce(
        (sum, f) =>
          f.awayTeamId !== r.teamId
            ? sum
            : sum + (type === 'goals' ? f.awayScore! : Number(f.awayScore! > f.homeScore!)),
        0,
      );
    };
  const recordedFixtures = fixtures.filter(isRecordedStandingResult);
  const tunisiaFirstLeg =
    policy === 'tunisiaLigue1' ? tunisiaFirstLegCriteria(teams, recordedFixtures) : [];
  const laliga = (tied: Row[]): Row[][] =>
    byHeadToHead(
      tied,
      recordedFixtures,
      2,
      tied.length === 2 ? ['diff'] : ['points', 'diff'],
      (level) => (level.length < tied.length ? laliga(level) : totals(level)),
      'none',
      // Until both legs are final, use the current table's measurable totals.
      totals,
    );
  const criteria = (tied: Row[]): Row[][] => {
    switch (policy) {
      case 'fifa2022':
        return partition(tied, overall, (level) =>
          byHeadToHead(level, fixtures, 1, [...mini], unresolved),
        );
      case 'fifa2026':
        return byHeadToHead(tied, fixtures, 1, [...mini], totals, 'any');
      case 'caf':
        return byHeadToHead(
          tied,
          fixtures,
          1,
          tied.length === 2 ? ['points'] : [...mini],
          totals,
          'two',
        );
      case 'cafClubs':
        return tied.length === 2
          ? byHeadToHead(tied, fixtures, 2, ['points', 'diff', 'away'], totals)
          : byHeadToHead(tied, fixtures, 2, [...mini, 'away'], unresolved);
      case 'frmf': {
        const final = (level: Row[]) => partition(level, [wins, gf], unresolved);
        return tied.length === 2
          ? byHeadToHead(tied, recordedFixtures, 2, ['diff'], final, 'none', final)
          : partition(tied, [gd], final);
      }
      case 'premier':
        return partition(tied, overall, (level) =>
          byHeadToHead(level, fixtures, 2, ['points', 'away'], unresolved),
        );
      case 'ligue1': {
        const remaining = (level: Row[]) =>
          partition(level, [gf, wins, awayTotal('wins')], unresolved);
        return partition(tied, [gd], (level) =>
          byHeadToHead(
            level,
            recordedFixtures,
            2,
            ['points', 'diff'],
            remaining,
            'none',
            remaining,
          ),
        );
      }
      case 'serieA':
        return byHeadToHead(tied, recordedFixtures, 2, ['points', 'diff'], totals, 'none', totals);
      case 'bundesliga':
        return partition(tied, overall, (level) =>
          byHeadToHead(level, recordedFixtures, 2, ['diff', 'away'], (other) =>
            partition(other, [awayTotal('goals')], unresolved),
          ),
        );
      case 'laliga':
        return laliga(tied);
      case 'tunisiaLigue1': {
        // FTF Art. 22: direct points and aggregate GD, first-leg-phase totals, then
        // goals among the clubs still tied. Fair play and federation draws are unavailable.
        const direct = miniTable(tied, recordedFixtures, 2, true);
        if (!direct) return unresolved(tied);
        return partition(
          tied,
          [(row) => direct.get(row.teamId)!.points, (row) => direct.get(row.teamId)!.diff],
          (level) =>
            partition(level, tunisiaFirstLeg, (stillTied) =>
              byHeadToHead(stillTied, recordedFixtures, 2, ['goals'], unresolved),
            ),
        );
      }
      case 'uefaLeague':
        return partition(tied, uefa, unresolved);
      default:
        return competitionId == null ? totals(tied) : [tied];
    }
  };
  let rank = 1;
  const buckets = partition(
    teams,
    keepProviderTieBreaks ? [(r) => r.points, (r) => -r.rank] : [(r) => r.points],
    criteria,
  );
  return [
    ...buckets.flatMap((bucket) => {
      const rankEnd = rank + bucket.length - 1;
      // Measured totals can order the display of a tie without deciding an official position.
      const sorted = partition(bucket, overall, unresolved).flatMap((level) =>
        [...level].sort(
          (a, b) =>
            (policy === 'uefaLeague'
              ? (a.team?.code ?? a.team?.shortName?.en ?? a.team?.name.en ?? '').localeCompare(
                  b.team?.code ?? b.team?.shortName?.en ?? b.team?.name.en ?? '',
                  'en',
                )
              : 0) ||
            a.rank - b.rank ||
            a.teamId - b.teamId,
        ),
      );
      const result = sorted.map((row) => ({ ...row, rank, rankEnd, provisional: true }));
      rank = rankEnd + 1;
      return result;
    }),
    ...rows.filter((r) => r.teamId == null),
  ];
}

export function isRecordedStandingResult(fixture: RankingFixture) {
  return scored.has(fixture.statusCode) && fixture.homeScore != null && fixture.awayScore != null;
}
