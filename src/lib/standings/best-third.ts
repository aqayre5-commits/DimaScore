import type { StandingRow } from '@/lib/db/queries';

export interface BestThirdRow {
  crossGroupRank: number;
  rankEnd: number;
  group: string;
  teamId: number | null;
  rank: number;
  points: number;
  played: number;
  won: number | null;
  drawn: number | null;
  lost: number | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
  goalDiff: number | null;
  form: string | null;
  team: StandingRow['team'];
}

export interface BestThirdResult {
  rows: BestThirdRow[];
  hasTiesRequiringFallback: boolean;
}

/**
 * Derive sorted best-third-placed table from group standings.
 * Sort: points DESC → goalDiff DESC → goalsFor DESC → shared ranks when the remaining criteria are unavailable.
 * FIFA's full chain (fair-play, world ranking) requires unseeded data.
 */
export function computeBestThirdPlaced(standings: StandingRow[]): BestThirdResult {
  const eligibleGroups = standings.filter(
    (s) =>
      s.rank <= 3 && (s.rankEnd ?? s.rank) >= 3 && !s.groupLabel.toLowerCase().includes('ranking'),
  );
  const thirdPlaced = eligibleGroups.filter((s) => s.rank === 3 && (s.rankEnd ?? 3) === 3);

  const sorted = [...thirdPlaced].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const diffB = b.goalDiff ?? 0;
    const diffA = a.goalDiff ?? 0;
    if (diffB !== diffA) return diffB - diffA;
    const gfB = b.goalsFor ?? 0;
    const gfA = a.goalsFor ?? 0;
    if (gfB !== gfA) return gfB - gfA;
    return 0;
  });

  const key = (row: StandingRow) => JSON.stringify([row.points, row.goalDiff, row.goalsFor]);
  const hasTiesRequiringFallback =
    eligibleGroups.length > thirdPlaced.length || new Set(sorted.map(key)).size < sorted.length;
  const positions = new Map<string, { start: number; end: number }>();
  sorted.forEach((row, i) => {
    const rank = positions.get(key(row)) ?? { start: i + 1, end: i + 1 };
    rank.end = i + 1;
    positions.set(key(row), rank);
  });
  const rows: BestThirdRow[] = sorted.map((row) => ({
    crossGroupRank: positions.get(key(row))!.start,
    rankEnd: positions.get(key(row))!.end,
    group: row.groupLabel,
    teamId: row.teamId,
    rank: row.rank,
    points: row.points,
    played: row.played,
    won: row.won,
    drawn: row.drawn,
    lost: row.lost,
    goalsFor: row.goalsFor,
    goalsAgainst: row.goalsAgainst,
    goalDiff: row.goalDiff,
    form: row.form,
    team: row.team,
  }));

  return { rows, hasTiesRequiringFallback };
}
