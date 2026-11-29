'use client';

import { createContext, useContext } from 'react';
import { useLiveFixtures } from '@/hooks/useLiveFixtures';

export interface LiveMatchState {
  homeScore: number | null;
  awayScore: number | null;
  homeScorePen: number | null;
  awayScorePen: number | null;
  statusCode: string;
  minute: number | null;
  extraMinute: number | null;
  scoreRevision: number;
  eventsRevision: number;
  awaitingUpdate: boolean;
}

const LiveMatchContext = createContext<LiveMatchState | null>(null);

export function useLiveMatch() {
  return useContext(LiveMatchContext);
}

export function MatchLiveUpdater({
  fixtureId,
  initialStatus,
  initialHomeScore,
  initialAwayScore,
  initialMinute,
  initialExtraMinute,
  initialHomePenalties,
  initialAwayPenalties,
  initialLiveRevision,
  initialScoreRevision,
  initialEventsRevision,
  observe,
  children,
}: {
  fixtureId: number;
  initialStatus: string;
  initialHomeScore: number | null;
  initialAwayScore: number | null;
  initialMinute: number | null;
  initialExtraMinute: number | null;
  initialHomePenalties: number | null;
  initialAwayPenalties: number | null;
  initialLiveRevision: number;
  initialScoreRevision: number;
  initialEventsRevision: number;
  observe: boolean;
  children: React.ReactNode;
}) {
  const patch = useLiveFixtures(observe).get(fixtureId);
  const initial: LiveMatchState = {
    homeScore: initialHomeScore,
    awayScore: initialAwayScore,
    homeScorePen: initialHomePenalties,
    awayScorePen: initialAwayPenalties,
    statusCode: initialStatus,
    minute: initialMinute,
    extraMinute: initialExtraMinute,
    scoreRevision: initialScoreRevision,
    eventsRevision: initialEventsRevision,
    awaitingUpdate: false,
  };
  // Use the same published patch as the ticker, cards, and live table.
  const state: LiveMatchState =
    patch && (patch.liveRevision ?? 0) >= initialLiveRevision
      ? {
          ...patch,
          scoreRevision: patch.scoreRevision ?? 0,
          eventsRevision: patch.eventsRevision ?? 0,
          awaitingUpdate: patch.awaitingUpdate ?? false,
        }
      : initial;
  return <LiveMatchContext.Provider value={state}>{children}</LiveMatchContext.Provider>;
}
