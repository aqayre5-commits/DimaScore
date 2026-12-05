import { rankingPolicy } from '@/lib/standings/ranking';
import { getCompetitionFormat } from './formats';
import { PREMIER_LEAGUE_ID } from './premier-league-featured';
import type { TrackerAdjustment } from './standings-tracker';

const TRACKER_TEAM_COUNTS: Readonly<Partial<Record<number, number>>> = {
  [PREMIER_LEAGUE_ID]: 20,
  61: 18, // Ligue 1 (verified tracker editions use the 18-club format)
  78: 18, // Bundesliga
  135: 20, // Serie A
  140: 20, // La Liga
  200: 16, // Botola Pro
  201: 16, // Botola Pro 2
};

// Current editions whose participant counts were checked against recorded fixtures and standings.
const CURRENT_TEAM_COUNTS: Readonly<Partial<Record<number, number>>> = {
  44: 14, // Women’s Super League
  82: 14, // Frauen Bundesliga
  139: 12, // Serie A Women
  142: 16, // Liga F
  186: 16, // Algerian Ligue 1
  202: 16, // Tunisian Ligue 1
  203: 18, // Süper Lig
  233: 20, // Egyptian Premier League regular phase
  301: 14, // UAE Pro League
  307: 18, // Saudi Pro League
};

export function supportsLeagueStandingsTracker(competitionId: number): boolean {
  return getCompetitionFormat(competitionId)?.kind === 'league';
}

export function trackerTeamCount(competitionId: number, seasonYear?: number): number | null {
  if (competitionId === 233) {
    // Verified regular-phase schedules. Egypt used byes with 21 clubs in 2025/26.
    if (seasonYear === 2024) return 18;
    if (seasonYear === 2025) return 21;
  }
  const currentTeamCount = CURRENT_TEAM_COUNTS[competitionId];
  if (currentTeamCount && (seasonYear === 2026 || seasonYear == null)) {
    return currentTeamCount;
  }
  const teamCount = TRACKER_TEAM_COUNTS[competitionId];
  if (!teamCount) return null;
  if (seasonYear == null) return teamCount;
  if (competitionId === PREMIER_LEAGUE_ID) return seasonYear >= 2022 ? teamCount : null;
  return rankingPolicy(competitionId, seasonYear) ? teamCount : null;
}

export function trackerSeasonRounds(competitionId: number, teamCount: number): number {
  // Each Egyptian club plays every other club once. Odd schedules require one bye per round.
  return competitionId === 233 ? teamCount - 1 + (teamCount % 2) : 2 * (teamCount - 1);
}

export function datedTrackerAdjustments(
  competitionId: number,
  seasonYear: number,
): TrackerAdjustment[] {
  if (competitionId === 44 && seasonYear === 2026) {
    // WSL Football published the tribunal’s three-point Crystal Palace penalty on 24 November.
    // https://www.wslfootball.com/news/wsl-football-statement-crystal-palace
    return [{ teamId: 15409, effectiveDate: '2026-11-24', points: -3 }];
  }
  return [];
}
