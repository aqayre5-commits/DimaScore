import { rankingPolicy } from '@/lib/standings/ranking';
import { getCompetitionFormat } from './formats';
import { PREMIER_LEAGUE_ID } from './premier-league-featured';

const TRACKER_TEAM_COUNTS: Readonly<Partial<Record<number, number>>> = {
  [PREMIER_LEAGUE_ID]: 20,
  61: 18, // Ligue 1 (verified tracker editions use the 18-club format)
  78: 18, // Bundesliga
  135: 20, // Serie A
  140: 20, // La Liga
  200: 16, // Botola Pro
  201: 16, // Botola Pro 2
};

export function supportsLeagueStandingsTracker(competitionId: number): boolean {
  return getCompetitionFormat(competitionId)?.kind === 'league';
}

export function trackerTeamCount(competitionId: number, seasonYear?: number): number | null {
  const teamCount = TRACKER_TEAM_COUNTS[competitionId];
  if (!teamCount) return null;
  if (seasonYear == null) return teamCount;
  if (competitionId === PREMIER_LEAGUE_ID) return seasonYear >= 2022 ? teamCount : null;
  return rankingPolicy(competitionId, seasonYear) ? teamCount : null;
}
