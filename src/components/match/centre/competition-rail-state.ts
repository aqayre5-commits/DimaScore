'use client';

import { useSyncExternalStore } from 'react';
import type { RailGroup } from './competition-rail-data';

export type RailMode = 'type' | 'country';

interface RailBrowseState {
  mode: RailMode;
  countryCode: string | null;
  searches: Record<RailMode, string>;
  expanded: Partial<Record<RailGroup['id'], boolean>>;
  favouritesOpen: boolean;
}

const storageKey = 'dimascore:competition-browse';
const defaultState: RailBrowseState = {
  mode: 'type',
  countryCode: null,
  searches: { type: '', country: '' },
  expanded: {},
  favouritesOpen: false,
};
const listeners = new Set<() => void>();
let current: RailBrowseState | undefined;

function getSnapshot(): RailBrowseState {
  if (current) return current;

  // The country directory mounts its own AppShell. Keep the view through that
  // transition and share it between the desktop rail and the mobile drawer.
  try {
    const saved = JSON.parse(
      sessionStorage.getItem(storageKey) ?? 'null',
    ) as Partial<RailBrowseState> | null;
    current = {
      mode: saved?.mode === 'country' ? 'country' : 'type',
      countryCode: typeof saved?.countryCode === 'string' ? saved.countryCode : null,
      searches: {
        type: typeof saved?.searches?.type === 'string' ? saved.searches.type : '',
        country: typeof saved?.searches?.country === 'string' ? saved.searches.country : '',
      },
      expanded: saved?.expanded ?? {},
      favouritesOpen: saved?.favouritesOpen === true,
    };
  } catch {
    current = defaultState;
  }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getServerSnapshot = () => defaultState;

export function useCompetitionRailState() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function updateCompetitionRail(update: Partial<RailBrowseState>) {
  current = { ...getSnapshot(), ...update };
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(current));
  } catch {
    // The mounted rail still works when browser storage is unavailable.
  }
  for (const listener of listeners) listener();
}
