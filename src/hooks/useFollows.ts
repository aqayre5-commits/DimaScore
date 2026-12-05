import { useMemo, useSyncExternalStore } from 'react';
import { getServerSnapshot, getSnapshot, subscribe, toggleFav } from '@/lib/favourites/client';
import type { PlayerSnapshot, TeamSnapshot } from '@/lib/favourites/store';

/**
 * Client-only "favourites" store (no auth), exposed via useSyncExternalStore so it is SSR-safe
 * (the server snapshot is empty) and hydration-safe. Backed by localStorage under
 * `dimascore:follows` (schema v2, migrated from the earlier id-array shape; see
 * `@/lib/favourites/store`). Tracks favourite competitions, teams, matches and players, in the user's
 * order, and syncs across tabs. The Set-based API below is what the stars across the site use,
 * and what the rail's Pinned list reads (`followedComps`).
 */
export function useFollows() {
  const favourites = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return useMemo(
    () => ({
      followedTeams: new Set(favourites.teams.map((t) => t.id)),
      followedComps: new Set(favourites.comps.map((c) => c.id)),
      followedMatches: new Set(favourites.matches.map((m) => m.id)),
      followedPlayers: new Set(favourites.players.map((p) => p.id)),
      savedPlayers: favourites.players,
      toggleTeam: (id: number, snap?: TeamSnapshot) => toggleFav('teams', id, snap),
      toggleComp: (id: number) => toggleFav('comps', id),
      toggleMatch: (id: number) => toggleFav('matches', id),
      togglePlayer: (id: number, snap?: PlayerSnapshot) => toggleFav('players', id, snap),
    }),
    [favourites],
  );
}
