/** Shape returned by /api/v1/live and consumed by useLiveFixtures (shared browser poll). */
export interface LiveFixturePatch {
  id: number;
  competitionId?: number | null;
  seasonYear?: number;
  round?: string | null;
  liveRevision?: number;
  scoreRevision?: number;
  eventsRevision?: number;
  awaitingUpdate?: boolean;
  standingHomePlayed?: number | null;
  standingAwayPlayed?: number | null;
  homeTeamId: number | null;
  awayTeamId: number | null;
  statusCode: string;
  minute: number | null;
  extraMinute: number | null;
  homeScore: number | null;
  awayScore: number | null;
  homeScorePen: number | null;
  awayScorePen: number | null;
}
