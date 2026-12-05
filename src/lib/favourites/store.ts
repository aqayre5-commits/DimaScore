/**
 * Favourites store, pure functions only (no React, no window): the versioned localStorage schema,
 * the migration from the earlier shape, the limits and the ordering. The browser binding lives in
 * `client.ts`; the `useFollows` hook sits on top of it.
 *
 * Storage key `dimascore:follows` is the one the site already uses. v1 was
 * `{ teams: number[], comps: number[], matches: number[] }`; v2 is
 * `{ v: 2, comps: [{id,t}], teams: [{id,t,n?,h?,l?}], matches: [{id,t}], players?: [{id,t,n?,slug?}] }`.
 * A missing players list in an existing v2 value means no followed players.
 */

export const STORAGE_KEY = 'dimascore:follows';
export const SCHEMA_VERSION = 2;

/** Matches prune the oldest first. The other lists refuse additions past their cap. */
export const LIMITS = { comps: 50, teams: 100, matches: 200, players: 100 } as const;

interface TimedFavourite {
  id: number;
  /** Time added (ms since epoch). 0 = migrated from the earlier shape. */
  t: number;
}
export type FavComp = TimedFavourite;

export interface FavTeam extends TimedFavourite {
  /** Name snapshot, taken when the team was starred (so the rail needs no lookup). */
  n?: string;
  /** Team page path snapshot, e.g. /en/club/renaissance-berkane-962. */
  h?: string;
  /** Crest URL snapshot. */
  l?: string;
}
export type FavMatch = TimedFavourite;

export interface FavPlayer extends TimedFavourite {
  n?: string;
  slug?: string;
}

export interface Favourites {
  v: typeof SCHEMA_VERSION;
  comps: FavComp[];
  teams: FavTeam[];
  matches: FavMatch[];
  players: FavPlayer[];
  /**
   * Rail groups the visitor collapsed (ids such as "cups"). Kept in this same stored value so the
   * site's local storage still holds just the theme and this one key.
   */
  collapsed: string[];
}

export type FavKind = 'comps' | 'teams' | 'matches' | 'players';

export const EMPTY: Favourites = {
  v: SCHEMA_VERSION,
  comps: [],
  teams: [],
  matches: [],
  players: [],
  collapsed: [],
};

const isId = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0;
const str = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' && v.length > 0 ? v.slice(0, max) : undefined;
const time = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;

function dedupe<T extends { id: number }>(list: T[]): T[] {
  const seen = new Set<number>();
  return list.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)));
}

/**
 * Reads whatever is stored (null, junk, v1 or v2) into a valid v2 value. v1 id arrays become
 * entries with t = 0, in the stored order. Unknown or invalid entries are dropped, duplicates are
 * removed, and the limits are applied.
 */
export function migrate(raw: unknown): Favourites {
  if (!raw || typeof raw !== 'object') return EMPTY;
  const o = raw as Record<string, unknown>;
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  let comps: FavComp[];
  let teams: FavTeam[];
  let matches: FavMatch[];
  let players: FavPlayer[] = [];
  if (o.v === SCHEMA_VERSION) {
    const entry = (x: unknown): Record<string, unknown> | null =>
      x && typeof x === 'object' ? (x as Record<string, unknown>) : null;
    const timed = (value: unknown): TimedFavourite[] =>
      list(value).flatMap((x) => {
        const e = entry(x);
        return e && isId(e.id) ? [{ id: e.id, t: time(e.t) }] : [];
      });
    comps = timed(o.comps);
    players = list(o.players).flatMap((x) => {
      const e = entry(x);
      if (!e || !isId(e.id)) return [];
      return [{ id: e.id, t: time(e.t), ...playerSnapshot(e) }];
    });
    teams = list(o.teams).flatMap((x) => {
      const e = entry(x);
      if (!e || !isId(e.id)) return [];
      const team: FavTeam = { id: e.id, t: time(e.t) };
      const n = str(e.n, 80);
      const h = str(e.h, 200);
      const l = str(e.l, 300);
      if (n) team.n = n;
      if (h) team.h = h;
      if (l) team.l = l;
      return [team];
    });
    matches = timed(o.matches);
  } else {
    comps = list(o.comps)
      .filter(isId)
      .map((id) => ({ id, t: 0 }));
    teams = list(o.teams)
      .filter(isId)
      .map((id) => ({ id, t: 0 }));
    matches = list(o.matches)
      .filter(isId)
      .map((id) => ({ id, t: 0 }));
  }
  return {
    v: SCHEMA_VERSION,
    comps: dedupe(comps).slice(0, LIMITS.comps),
    teams: dedupe(teams).slice(0, LIMITS.teams),
    matches: pruneMatches(dedupe(matches)),
    players: dedupe(players).slice(0, LIMITS.players),
    collapsed: Array.isArray(o.collapsed)
      ? [
          ...new Set(
            o.collapsed.filter((x): x is string => typeof x === 'string' && x.length <= 24),
          ),
        ].slice(0, 8)
      : [],
  };
}

/** Parses a raw localStorage string (or null). Never throws. */
export function parseStored(raw: string | null): Favourites {
  if (!raw) return EMPTY;
  try {
    return migrate(JSON.parse(raw));
  } catch {
    return EMPTY;
  }
}

export function serialise(f: Favourites): string {
  return JSON.stringify(f);
}

/** Keeps the newest LIMITS.matches starred matches (oldest `t` pruned first; stable for ties). */
function pruneMatches(list: FavMatch[]): FavMatch[] {
  if (list.length <= LIMITS.matches) return list;
  const drop = new Set(
    list
      .map((m, i) => ({ m, i }))
      .sort((a, b) => a.m.t - b.m.t || a.i - b.i)
      .slice(0, list.length - LIMITS.matches)
      .map((x) => x.m.id),
  );
  return list.filter((m) => !drop.has(m.id));
}

export interface AddResult {
  state: Favourites;
  /** false when the item was refused because the limit for that kind is reached. */
  ok: boolean;
}

export function has(f: Favourites, kind: FavKind, id: number): boolean {
  return f[kind].some((x) => x.id === id);
}

export function addComp(f: Favourites, id: number, now: number): AddResult {
  if (has(f, 'comps', id)) return { state: f, ok: true };
  if (f.comps.length >= LIMITS.comps) return { state: f, ok: false };
  return { state: { ...f, comps: [...f.comps, { id, t: now }] }, ok: true };
}

export type TeamSnapshot = Pick<FavTeam, 'n' | 'h' | 'l'>;

export function addTeam(f: Favourites, id: number, now: number, snap?: TeamSnapshot): AddResult {
  const existing = f.teams.find((x) => x.id === id);
  if (existing) {
    // Opportunistically fill the snapshot for teams migrated without one.
    if (snap && (snap.n || snap.h || snap.l) && !existing.n) {
      const next = { ...existing, ...definedOnly(snap) };
      return { state: { ...f, teams: f.teams.map((x) => (x.id === id ? next : x)) }, ok: true };
    }
    return { state: f, ok: true };
  }
  if (f.teams.length >= LIMITS.teams) return { state: f, ok: false };
  return {
    state: { ...f, teams: [...f.teams, { id, t: now, ...definedOnly(snap ?? {}) }] },
    ok: true,
  };
}

function definedOnly(s: TeamSnapshot): TeamSnapshot {
  const out: TeamSnapshot = {};
  if (s.n) out.n = s.n.slice(0, 80);
  if (s.h) out.h = s.h.slice(0, 200);
  if (s.l) out.l = s.l.slice(0, 300);
  return out;
}

export function addMatch(f: Favourites, id: number, now: number): AddResult {
  if (has(f, 'matches', id)) return { state: f, ok: true };
  return { state: { ...f, matches: pruneMatches([...f.matches, { id, t: now }]) }, ok: true };
}

export type PlayerSnapshot = Pick<FavPlayer, 'n' | 'slug'>;

function playerSnapshot(input: { n?: unknown; slug?: unknown }): PlayerSnapshot {
  const n = str(input.n, 80);
  const slug = str(input.slug, 150);
  return { ...(n && { n }), ...(slug && /^[\p{L}\p{M}\p{N}-]+$/u.test(slug) && { slug }) };
}

export function addPlayer(
  f: Favourites,
  id: number,
  now: number,
  snap?: PlayerSnapshot,
): AddResult {
  if (has(f, 'players', id)) return { state: f, ok: true };
  if (f.players.length >= LIMITS.players) return { state: f, ok: false };
  return {
    state: { ...f, players: [...f.players, { id, t: now, ...playerSnapshot(snap ?? {}) }] },
    ok: true,
  };
}

export function remove(f: Favourites, kind: FavKind, id: number): Favourites {
  if (!has(f, kind, id)) return f;
  return { ...f, [kind]: (f[kind] as { id: number }[]).filter((x) => x.id !== id) } as Favourites;
}

/**
 * Moves one entry to `toIndex` (clamped) inside its own list. Competitions and teams are ordered
 * separately because they are separate lists.
 */
export function move(
  f: Favourites,
  kind: 'comps' | 'teams',
  id: number,
  toIndex: number,
): Favourites {
  const list = [...f[kind]] as { id: number }[];
  const from = list.findIndex((x) => x.id === id);
  if (from < 0) return f;
  const to = Math.max(0, Math.min(list.length - 1, toIndex));
  if (to === from) return f;
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  return { ...f, [kind]: list } as Favourites;
}

/** Re-inserts an entry at a given index (used by Undo of a removal). */
export function restore<K extends 'comps' | 'teams' | 'players'>(
  f: Favourites,
  kind: K,
  entry: Favourites[K][number],
  index: number,
): Favourites {
  if (has(f, kind, entry.id)) return f;
  const list = [...f[kind]] as Favourites[K][number][];
  list.splice(Math.max(0, Math.min(list.length, index)), 0, entry);
  return { ...f, [kind]: list.slice(0, LIMITS[kind]) } as Favourites;
}

export function indexOf(f: Favourites, kind: FavKind, id: number): number {
  return f[kind].findIndex((x) => x.id === id);
}

/** Marks a rail group collapsed or open. */
export function setCollapsed(f: Favourites, group: string, collapsed: boolean): Favourites {
  const has = f.collapsed.includes(group);
  if (has === collapsed) return f;
  return {
    ...f,
    collapsed: collapsed ? [...f.collapsed, group] : f.collapsed.filter((g) => g !== group),
  };
}
