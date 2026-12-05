import type { StandingRow } from '@/lib/db/queries';
import { getCompetitionFormat } from '@/lib/competitions/formats';
import { applyResult } from './apply-result';
import { isStandingsFixture, rankProvisionalStandings, type RankingFixture } from './ranking';

/** Minimal fixture shape needed to aggregate a group table. */
export interface ComputeFixture extends RankingFixture {
  /** Edition the fixture belongs to. Required so a past edition can't be attributed
   *  to the current season's group table (both share teams + competition id). */
  seasonYear: number | null;
}

const FINISHED = new Set(['FT', 'AET', 'PEN', 'WO', 'AWD']);

function reconcileLeagueRanks(rows: StandingRow[], seasonYear: number): StandingRow[] {
  const competitionId = rows[0]?.competitionId;
  if (competitionId == null || getCompetitionFormat(competitionId, seasonYear)?.kind !== 'league')
    return rows;

  const teams = rows.filter(({ teamId }) => teamId != null);
  const pointsByRank = new Map<number, number>();
  const mixedPointRank = teams.some((row) => {
    const points = pointsByRank.get(row.rank);
    pointsByRank.set(row.rank, row.points);
    return points != null && points !== row.points;
  });
  if (!mixedPointRank) return rows;

  // A stale provider rank cannot place clubs with different points in the same
  // position. Keep provider tie-breaks within a given points total.
  const ordered = teams.sort((a, b) => b.points - a.points || a.rank - b.rank);
  const tied: StandingRow[][] = [];
  for (const row of ordered) {
    const bucket = tied.at(-1);
    if (bucket?.[0].points === row.points && bucket[0].rank === row.rank) bucket.push(row);
    else tied.push([row]);
  }
  let nextRank = 1;
  const ranked = tied.flatMap((bucket) => {
    const rank = nextRank;
    nextRank += bucket.length;
    return bucket.map((row) => ({ ...row, rank, rankEnd: nextRank - 1, provisional: true }));
  });
  return [...ranked, ...rows.filter(({ teamId }) => teamId == null)];
}

/**
 * Fallback group-standings computation. When a group's API standings don't yet reflect all of its
 * finished fixtures — `sum(played) < 2 × finishedFixtures`, i.e. the feed is empty, stale, or only
 * partially synced — rebuild the whole group from those results: aggregate P/W/D/L/GF/GA/GD/Pts
 * (+ a W/D/L form string) and apply the edition ranking policy. Groups whose API table already accounts
 * for every finished fixture, or that have no finished fixtures, keep their provider totals and
 * tie-breaks. League positions are reconciled only when a provider rank spans different points.
 *
 * Used to fix cases where the upstream standings feed is empty/stale but the fixture results are
 * correct (e.g. the WC 2026 origin-cache gap). The team→group mapping comes from the standings rows
 * themselves; fixtures (which carry no group) are attributed by requiring both teams in the group.
 *
 * `fixtures` should be ordered by kickoff ascending so the form string reads oldest→newest.
 * Only fixtures whose `seasonYear` matches `seasonYear` are counted — the standings rows are for a
 * single edition, and a competition's team pairings recur across editions, so without this filter a
 * past edition's result would leak into the current table.
 */
export function applyComputedStandings(
  rows: StandingRow[],
  fixtures: ComputeFixture[],
  seasonYear: number,
): StandingRow[] {
  const result = rows.map((r) => ({ ...r }));

  const byGroup = new Map<string, StandingRow[]>();
  for (const r of result) {
    const arr = byGroup.get(r.groupLabel) ?? [];
    arr.push(r);
    byGroup.set(r.groupLabel, arr);
  }

  const finished = [...new Map(fixtures.map((f, i) => [f.id ?? -(i + 1), f])).values()].filter(
    (f) =>
      f.seasonYear === seasonYear &&
      FINISHED.has(f.statusCode) &&
      f.homeTeamId != null &&
      f.awayTeamId != null &&
      f.awayTeamId !== f.homeTeamId &&
      f.homeScore != null &&
      f.awayScore != null,
  );

  for (const [group, groupRows] of byGroup) {
    const byTeam = new Map<number, StandingRow>();
    for (const r of groupRows) if (r.teamId != null) byTeam.set(r.teamId, r);

    // The group's finished fixtures (both teams belong to this group).
    const groupFinished = finished.filter(
      (f) =>
        byTeam.has(f.homeTeamId!) &&
        byTeam.has(f.awayTeamId!) &&
        isStandingsFixture(groupRows[0]?.competitionId, seasonYear, f.round),
    );
    if (groupFinished.length === 0) continue;

    // Trust the API table only if it already reflects every finished result. Each finished
    // fixture contributes 2 to the group's total `played` (home + away). If the API sum is
    // short, the feed is empty or stale/partial (e.g. a just-finished match not yet synced),
    // so rebuild the whole group from fixtures. Real, fully-synced leagues skip this and keep
    // their API table verbatim (point deductions, H2H tiebreakers).
    const apiPlayed = groupRows.reduce((sum, r) => sum + (r.played ?? 0), 0);
    if (apiPlayed >= groupFinished.length * 2) continue;

    const counts = new Map<number, number>();
    for (const f of groupFinished) {
      for (const id of [f.homeTeamId!, f.awayTeamId!]) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    // Never replace a provider baseline with a smaller per-team fixture sample.
    if (groupRows.some((r) => r.played > (counts.get(r.teamId ?? -1) ?? 0))) continue;
    const adjustments = new Map(
      groupRows.map((r) => [
        r.teamId,
        r.won != null && r.drawn != null ? r.points - 3 * r.won - r.drawn : 0,
      ]),
    );
    // Reset before recompute so partial API data is replaced, not double-counted.
    for (const r of groupRows) {
      r.played = 0;
      r.won = 0;
      r.drawn = 0;
      r.lost = 0;
      r.goalsFor = 0;
      r.goalsAgainst = 0;
      r.goalDiff = 0;
      r.points = adjustments.get(r.teamId) ?? 0;
      r.form = null;
    }

    const form = new Map<number, string[]>();
    for (const f of groupFinished) {
      const home = byTeam.get(f.homeTeamId!)!;
      const away = byTeam.get(f.awayTeamId!)!;
      applyResult(home, f.homeScore!, f.awayScore!);
      applyResult(away, f.awayScore!, f.homeScore!);
      const hr = f.homeScore! > f.awayScore! ? 'W' : f.homeScore! < f.awayScore! ? 'L' : 'D';
      (form.get(f.homeTeamId!) ?? form.set(f.homeTeamId!, []).get(f.homeTeamId!)!).push(hr);
      const ar = hr === 'W' ? 'L' : hr === 'L' ? 'W' : 'D';
      (form.get(f.awayTeamId!) ?? form.set(f.awayTeamId!, []).get(f.awayTeamId!)!).push(ar);
    }

    for (const r of groupRows) {
      if (r.teamId != null && form.has(r.teamId)) r.form = form.get(r.teamId)!.join('');
    }
    byGroup.set(group, rankProvisionalStandings(groupRows, groupFinished));
  }

  return [...byGroup]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([, rows]) => reconcileLeagueRanks(rows, seasonYear));
}
