'use client';

/**
 * Browser binding for the favourites store: localStorage under `dimascore:follows`, a stable
 * snapshot for useSyncExternalStore, same-tab and cross-tab (storage event) notification, and a
 * tiny event bus so the toast can offer Undo for the last add or remove.
 */
import {
  EMPTY,
  STORAGE_KEY,
  addComp,
  addMatch,
  addPlayer,
  addTeam,
  indexOf,
  move,
  parseStored,
  remove,
  restore,
  setCollapsed,
  serialise,
  type AddResult,
  type FavKind,
  type Favourites,
  type PlayerSnapshot,
  type TeamSnapshot,
} from './store';

let cachedRaw: string | null = null;
let cachedValue: Favourites = EMPTY;
const listeners = new Set<() => void>();

export function getSnapshot(): Favourites {
  let raw: string | null = null;
  try {
    raw = typeof window === 'undefined' ? null : window.localStorage.getItem(STORAGE_KEY);
  } catch {
    raw = cachedRaw;
  }
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  cachedValue = parseStored(raw);
  return cachedValue;
}

export function getServerSnapshot(): Favourites {
  return EMPTY;
}

export function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', onStorage);
  };
}

function commit(next: Favourites) {
  const raw = serialise(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    /* storage unavailable (privacy mode): favourites just don't persist */
  }
  cachedRaw = raw;
  cachedValue = next;
  listeners.forEach((l) => l());
}

export interface FavEvent {
  kind: FavKind;
  id: number;
  action: 'added' | 'removed' | 'full';
  /** Team or player name snapshot, when known. */
  name?: string;
  /** Position the removed entry had, for Undo. */
  index?: number;
  seq: number;
}

const removedEntries = new Map<string, unknown>();
let seq = 0;
const eventListeners = new Set<(e: FavEvent) => void>();
export function onFavEvent(cb: (e: FavEvent) => void): () => void {
  eventListeners.add(cb);
  return () => eventListeners.delete(cb);
}
function emit(e: Omit<FavEvent, 'seq'>) {
  const ev = { ...e, seq: ++seq };
  eventListeners.forEach((l) => l(ev));
}

type FavouriteSnapshot = TeamSnapshot & PlayerSnapshot;

const addByKind: Record<
  FavKind,
  (state: Favourites, id: number, now: number, snap?: FavouriteSnapshot) => AddResult
> = { comps: addComp, teams: addTeam, matches: addMatch, players: addPlayer };

export function addFav(
  kind: FavKind,
  id: number,
  snap?: FavouriteSnapshot,
  opts?: { silent?: boolean },
) {
  const cur = getSnapshot();
  const now = Date.now();
  const res = addByKind[kind](cur, id, now, snap);
  if (!res.ok) {
    emit({ kind, id, action: 'full' });
    return false;
  }
  if (res.state !== cur) {
    commit(res.state);
    if (!opts?.silent) emit({ kind, id, action: 'added', name: snap?.n });
  }
  return true;
}

export function removeFav(kind: FavKind, id: number) {
  const cur = getSnapshot();
  const index = indexOf(cur, kind, id);
  if (index < 0) return;
  const name = kind === 'teams' || kind === 'players' ? cur[kind][index].n : undefined;
  removedEntries.set(`${kind}:${id}`, cur[kind][index]);
  commit(remove(cur, kind, id));
  emit({ kind, id, action: 'removed', name, index });
}

export function toggleFav(kind: FavKind, id: number, snap?: FavouriteSnapshot) {
  if (indexOf(getSnapshot(), kind, id) >= 0) removeFav(kind, id);
  else addFav(kind, id, snap);
}

export function moveFav(kind: 'comps' | 'teams', id: number, toIndex: number) {
  const cur = getSnapshot();
  const next = move(cur, kind, id, toIndex);
  if (next !== cur) commit(next);
}

/** Undo of the last event: an add is removed again, a removal is put back where it was. */
export function undoFav(e: FavEvent) {
  const cur = getSnapshot();
  if (e.action === 'added') {
    commit(remove(cur, e.kind, e.id));
    return;
  }
  if (e.action === 'removed') {
    const saved = removedEntries.get(`${e.kind}:${e.id}`) as { id: number; t: number } | undefined;
    const entry = saved ?? { id: e.id, t: Date.now() };
    if (e.kind === 'matches') {
      addFav('matches', e.id, undefined, { silent: true });
    } else {
      commit(restore(cur, e.kind, entry as never, e.index ?? cur[e.kind].length));
    }
  }
}

/** Remembers whether a rail group is collapsed (stored with the favourites, no extra key). */
export function setGroupCollapsed(group: string, collapsed: boolean) {
  const cur = getSnapshot();
  const next = setCollapsed(cur, group, collapsed);
  if (next !== cur) commit(next);
}
