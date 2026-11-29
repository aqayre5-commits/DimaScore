'use client';

import { useQuery } from '@tanstack/react-query';
import { qk } from '@/lib/query-keys';
import { fetchMatchEvents, fetchMatchLineups, fetchMatchStats } from '@/lib/api/match';
import type { MatchCoverage, MatchEvent, MatchLineup } from '@/lib/db/queries/match-detail';
import { useLiveMatch } from '@/components/match/MatchLiveUpdater';
import { isLive } from '@/lib/match-status';

const NO_EVENTS: MatchEvent[] = [];
const NO_LINEUPS: MatchLineup[] = [];

/** The scoreboard subscribes to the same cache as the panels without scheduling a second poll. */
export function useCentreBook(matchId: string, coverage: MatchCoverage | null, started: boolean) {
  const live = useLiveMatch();
  const refetchInterval = live && isLive(live.statusCode) ? 30_000 : false;
  const scoreRevision = live?.scoreRevision ?? 0;
  const eventsRevision = live?.eventsRevision ?? 0;
  const events = useQuery({
    queryKey: qk.matchEvents(matchId, scoreRevision, eventsRevision),
    queryFn: () => fetchMatchEvents(matchId, scoreRevision, eventsRevision),
    enabled: started && (coverage?.events ?? false),
    refetchInterval,
  });
  const lineups = useQuery({
    queryKey: qk.matchLineups(matchId),
    queryFn: () => fetchMatchLineups(matchId),
    enabled: coverage?.lineups ?? false,
    refetchInterval: coverage?.lineups ? refetchInterval : false,
  });
  return {
    events: events.data ?? NO_EVENTS,
    lineups: lineups.data ?? NO_LINEUPS,
  };
}

export function useCentreData(matchId: string, coverage: MatchCoverage | null, started: boolean) {
  const book = useCentreBook(matchId, coverage, started);
  const live = useLiveMatch();
  const stats = useQuery({
    queryKey: qk.matchStats(matchId),
    queryFn: () => fetchMatchStats(matchId),
    enabled: started && (coverage?.statisticsFixtures ?? false),
    refetchInterval: live && isLive(live.statusCode) ? 30_000 : false,
  });
  return {
    ...book,
    teamStats: stats.data?.teamStats ?? [],
  };
}
