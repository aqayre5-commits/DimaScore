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

type RankingCriterion = 'points' | 'goalDiff' | 'goalsFor';

function rankBuckets(
  rows: StandingRow[],
  [criterion, ...remaining]: RankingCriterion[],
): StandingRow[][] {
  if (rows.length < 2 || criterion == null) return [rows];

  const byValue = new Map<number, StandingRow[]>();
  for (const row of rows) {
    const value = row[criterion];
    // A missing measure leaves this bucket unresolved at the current criterion.
    if (value == null) return [rows];
    const bucket = byValue.get(value) ?? [];
    bucket.push(row);
    byValue.set(value, bucket);
  }

  return [...byValue]
    .sort(([a], [b]) => b - a)
    .flatMap(([, bucket]) => rankBuckets(bucket, remaining));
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

  const buckets = rankBuckets(thirdPlaced, ['points', 'goalDiff', 'goalsFor']);
  const hasTiesRequiringFallback =
    eligibleGroups.length > thirdPlaced.length || buckets.some((bucket) => bucket.length > 1);
  let nextRank = 1;
  const rows: BestThirdRow[] = buckets.flatMap((bucket) => {
    const crossGroupRank = nextRank;
    nextRank += bucket.length;
    const rankEnd = nextRank - 1;
    return bucket.map((row) => ({
      crossGroupRank,
      rankEnd,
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
  });

  return { rows, hasTiesRequiringFallback };
}
