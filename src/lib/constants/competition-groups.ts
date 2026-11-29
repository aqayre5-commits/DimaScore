/**
 * Left-rail grouping: Leagues, Cups, National teams. Every visible competition of the registry has
 * exactly one place. `main` rows come first, in the editorial order (it replaces the old Popular
 * list); `sub` rows (women's and youth) are the last rows behind each group's "Show more". The ids
 * are the registry's competition ids; ids missing from the registry are skipped at build time.
 */

export type RailGroupId = 'leagues' | 'cups' | 'national';

export interface RailGroupDef {
  id: RailGroupId;
  main: readonly number[];
  sub: readonly number[];
}

export const RAIL_GROUPS: readonly RailGroupDef[] = [
  {
    id: 'leagues',
    // Botola Pro, then the existing editorial order (POPULAR_ORDER), then the other leagues.
    main: [200, 39, 140, 61, 135, 78, 201, 307, 233, 186, 202, 301, 203],
    sub: [44, 82, 142, 139],
  },
  {
    id: 'cups',
    main: [2, 12, 822, 20, 3, 848, 45, 143, 15],
    sub: [525, 1191],
  },
  {
    id: 'national',
    main: [1, 6, 29, 36, 5, 4, 960, 9, 480],
    // Women's (WAFCON, Women's World Cup, Olympics) then youth.
    sub: [922, 8, 524, 1015, 953, 538, 973, 490, 587, 920, 950],
  },
];

/** Rows shown per group before "Show more" (Favourites do not count against it). */
export const GROUP_VISIBLE = 6;

/** Women's and youth competitions use the plain letter mark, not a crest. */
export const NO_CREST_IDS: ReadonlySet<number> = new Set(RAIL_GROUPS.flatMap((g) => [...g.sub]));

export interface GroupEntry<T> {
  entry: T;
  sub: boolean;
}

export interface BuiltGroup<T> {
  id: RailGroupId;
  /** Entries in display order: main first, then sub (women's and youth). Favourites removed. */
  rows: GroupEntry<T>[];
  /** Number of main rows (before the sub rows). */
  mainCount: number;
}

/**
 * Builds the groups from the registry entries. Favourite competitions leave their group (one place
 * each). Unknown ids are skipped. Registry entries that no group names are not guessed into a
 * group: they are returned in `ungrouped` so nothing disappears silently.
 */
export function buildGroups<T extends { id: number }>(
  byId: ReadonlyMap<number, T>,
  favouriteIds: ReadonlySet<number> = new Set(),
): { groups: BuiltGroup<T>[]; ungrouped: T[] } {
  const placed = new Set<number>();
  const groups = RAIL_GROUPS.map((g): BuiltGroup<T> => {
    const take = (ids: readonly number[], sub: boolean) =>
      ids.flatMap((id) => {
        const entry = byId.get(id);
        if (!entry) return [];
        placed.add(id);
        return favouriteIds.has(id) ? [] : [{ entry, sub }];
      });
    const main = take(g.main, false);
    const sub = take(g.sub, true);
    return { id: g.id, rows: [...main, ...sub], mainCount: main.length };
  });
  const ungrouped = [...byId.values()].filter((e) => !placed.has(e.id));
  return { groups, ungrouped };
}

/** Case- and accent-insensitive "contains" match used by the rail's filter box. */
export function normaliseForFilter(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, '')
    .toLowerCase()
    .trim();
}

export function matchesFilter(label: string, query: string): boolean {
  const q = normaliseForFilter(query);
  return q === '' || normaliseForFilter(label).includes(q);
}

/**
 * Visible rows of a group: the first `visible` rows when collapsed, all when expanded, and always
 * all matches while a filter is active. `hidden` is the count behind "Show N more".
 */
export function visibleRows<T>(
  rows: readonly GroupEntry<T>[],
  expanded: boolean,
  filtering: boolean,
  visible: number = GROUP_VISIBLE,
): { shown: GroupEntry<T>[]; hidden: number } {
  if (filtering || expanded || rows.length <= visible) return { shown: [...rows], hidden: 0 };
  return { shown: rows.slice(0, visible), hidden: rows.length - visible };
}
