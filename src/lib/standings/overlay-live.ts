import type { StandingRow } from '@/lib/db/queries';
import { isLive, SCORED_STATUSES_ARRAY } from '@/lib/match-status';
import { applyResult } from './apply-result';

/** Minimal in-progress fixture shape needed to overlay a live result onto a group table. */
export interface LiveResultFixture {
  id?: number;
  standingHomePlayed?: number | null;
  standingAwayPlayed?: number | null;
  competitionId?: number | null;
  seasonYear?: number;
  homeTeamId: number | null;
  awayTeamId: number | null;
  homeScore: number | null;
  awayScore: number | null;
  statusCode: string;
}

export function isPendingFinal(f: LiveResultFixture, homePlayed: number, awayPlayed: number) {
  return (
    (SCORED_STATUSES_ARRAY as readonly string[]).includes(f.statusCode) &&
    f.standingHomePlayed === homePlayed &&
    f.standingAwayPlayed === awayPlayed
  );
}

/**
 * Overlay in-progress match results onto a clone of a group's standings rows so the table ticks
 * live (points/GF/GA/GD/W-D-L), then re-sort by points → GD → GF and re-rank 1..n so the displayed
 * order, rank column, and rank-based qualification zones all reflect the live standings.
 *
 * Keep a recent regular-season final provisionally while both official played totals still equal
 * the captured pre-final baseline. A newer official table supersedes the overlay.
 */
export function overlayLiveStandings(
  rows: StandingRow[],
  liveFixtures: Iterable<LiveResultFixture>,
): { rows: StandingRow[]; liveTeamIds: Set<number> } {
  const liveTeamIds = new Set<number>();
  const officialPlayed = new Map(rows.map((r) => [r.teamId, r.played]));
  let applied = false;
  const clone = rows.map((r) => ({ ...r }));
  const byTeam = new Map<number, StandingRow>();
  for (const r of clone) if (r.teamId != null) byTeam.set(r.teamId, r);

  const { competitionId, seasonYear } = rows[0] ?? {};
  const seen = new Set<number>();
  for (const f of liveFixtures) {
    if (competitionId != null && f.competitionId !== undefined && f.competitionId !== competitionId)
      continue;
    if (seasonYear != null && f.seasonYear !== undefined && f.seasonYear !== seasonYear) continue;
    if (f.id != null && seen.has(f.id)) continue;
    const live = isLive(f.statusCode);
    if (f.homeTeamId == null || f.awayTeamId == null) continue;
    if (f.homeScore == null || f.awayScore == null) continue;
    const home = byTeam.get(f.homeTeamId);
    const away = byTeam.get(f.awayTeamId);
    // Attribute the fixture to this group only if both teams belong to it.
    if (!home || !away || home === away) continue;
    if (
      !live &&
      !isPendingFinal(f, officialPlayed.get(f.homeTeamId)!, officialPlayed.get(f.awayTeamId)!)
    )
      continue;
    if (f.id != null) seen.add(f.id);
    applyResult(home, f.homeScore, f.awayScore);
    applyResult(away, f.awayScore, f.homeScore);
    applied = true;
    if (live) {
      liveTeamIds.add(f.homeTeamId);
      liveTeamIds.add(f.awayTeamId);
    }
  }

  if (!applied) return { rows, liveTeamIds };

  clone.sort(
    (a, b) =>
      (b.points ?? 0) - (a.points ?? 0) ||
      (b.goalDiff ?? 0) - (a.goalDiff ?? 0) ||
      (b.goalsFor ?? 0) - (a.goalsFor ?? 0),
  );
  clone.forEach((r, i) => {
    r.rank = i + 1;
  });
  return { rows: clone, liveTeamIds };
}
