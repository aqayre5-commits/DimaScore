'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { LiveFixturePatch } from '@/lib/realtime/live-types';
import { LIVE_CODES_ARRAY } from '@/lib/match-status';
import { BUILD_ID } from '@/lib/constants/build';

export type { LiveFixturePatch };

const ACTIVE_MS = 7_500;
const IDLE_MS = 60_000;
const VERSION_POLL_MS = 5 * 60_000;
const LIVE_CODES = new Set<string>(LIVE_CODES_ARRAY);

interface LivePayload {
  fixtures: LiveFixturePatch[];
  buildId?: string;
}

async function fetchLiveFixtures(): Promise<LivePayload> {
  // Default cache mode (not no-store) so the browser sends If-None-Match and honours the
  // route's max-age=0 + s-maxage: cheap 304s on unchanged polls, fresh on every change.
  const res = await fetch('/api/v1/live');
  if (!res.ok) throw new Error(`live fetch failed: ${res.status}`);
  return (await res.json()) as LivePayload;
}

/**
 * Polls /api/v1/live and returns a Map of fixtureId → live patch.
 *
 * - Backs off to IDLE_MS when nothing is live (still catches kickoffs), runs at ACTIVE_MS
 *   while a match is live, and pauses entirely while the tab is hidden.
 * - The displayed clock uses the last provider observation and never invents progress.
 * - One shared query key means every surface dedupes onto a single request.
 */
export function useLiveFixtures(enabled = true): Map<number, LiveFixturePatch> {
  const { data } = useQuery({
    queryKey: ['live-fixtures'],
    enabled,
    queryFn: fetchLiveFixtures,
    refetchInterval: (query) => {
      const anyLive =
        query.state.data?.fixtures?.some((f) => LIVE_CODES.has(f.statusCode)) ?? false;
      return anyLive ? ACTIVE_MS : IDLE_MS;
    },
    refetchIntervalInBackground: false,
    // Catch up immediately on return-to-tab — the interval pauses while hidden, and the
    // global QueryProvider default disables focus refetches.
    refetchOnWindowFocus: 'always',
    staleTime: 5_000,
  });

  return useMemo(
    () => new Map((data?.fixtures ?? []).map((fixture) => [fixture.id, fixture])),
    [data?.fixtures],
  );
}

/**
 * True when the server's build id differs from this bundle's — i.e. a new deployment is live and
 * the open tab is running stale code. Shares the live-fixtures query (so it dedupes on live pages);
 * on idle/static pages it self-polls every VERSION_POLL_MS and pauses while the tab is hidden.
 */
export function useUpdateAvailable(): boolean {
  const { data } = useQuery({
    queryKey: ['live-fixtures'],
    queryFn: fetchLiveFixtures,
    refetchInterval: VERSION_POLL_MS,
    refetchIntervalInBackground: false,
    // A tab returning from days in the background should learn about a new deploy
    // (and any live matches) immediately, not at the next 5-minute tick.
    refetchOnWindowFocus: 'always',
    staleTime: 0,
  });
  const serverBuildId = data?.buildId;
  return serverBuildId != null && serverBuildId !== BUILD_ID;
}

/**
 * True once the shared live-fixtures query has resolved at least once this session.
 * Lets surfaces treat the feed as authoritative: a fixture whose server-rendered status
 * is live but which is absent from a successful payload is not live anymore (the feed
 * only returns live + last-4h-finished fixtures). Observes the same query — no extra
 * network beyond the shared poll.
 */
export function useLiveFeedReady(): boolean {
  const { isSuccess } = useQuery({
    queryKey: ['live-fixtures'],
    queryFn: fetchLiveFixtures,
    refetchOnWindowFocus: 'always',
    staleTime: 0,
  });
  return isSuccess;
}
