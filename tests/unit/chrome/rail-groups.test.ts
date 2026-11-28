import { describe, expect, it } from 'vitest';
import {
  GROUP_VISIBLE,
  NO_CREST_IDS,
  RAIL_GROUPS,
  buildGroups,
  matchesFilter,
  visibleRows,
} from '@/lib/constants/competition-groups';
import { directoryEntries } from '@/lib/constants/competition-directory';
import { MOROCCO_SET, DEFAULT_SET, suggestedCompetitionIds } from '@/lib/favourites/suggest';

const registry = new Map(
  directoryEntries('en').map((e) => [e.competitionId, { id: e.competitionId, label: e.labelKey }]),
);

describe('rail groups', () => {
  it('names every visible registry competition exactly once (48 in three groups)', () => {
    const all = RAIL_GROUPS.flatMap((g) => [...g.main, ...g.sub]);
    expect(new Set(all).size).toBe(all.length);
    expect(registry.size).toBe(48);
    expect(all.filter((id) => !registry.has(id))).toEqual([]);
    expect([...registry.keys()].filter((id) => !all.includes(id))).toEqual([]);
    expect(RAIL_GROUPS.map((g) => g.main.length + g.sub.length)).toEqual([17, 11, 20]);
  });

  it('keeps the editorial order: Botola Pro first in Leagues, World Cup first in National teams', () => {
    const { groups } = buildGroups(registry);
    expect(groups.map((g) => g.id)).toEqual(['leagues', 'cups', 'national']);
    expect(groups[0].rows[0].entry.id).toBe(200);
    expect(groups[1].rows[0].entry.id).toBe(2);
    expect(groups[2].rows[0].entry.id).toBe(1);
  });

  it("puts women's and youth rows after the main rows and flags them", () => {
    const { groups } = buildGroups(registry);
    for (const g of groups) {
      const firstSub = g.rows.findIndex((r) => r.sub);
      expect(firstSub).toBe(g.mainCount);
      expect(g.rows.slice(g.mainCount).every((r) => r.sub)).toBe(true);
    }
    expect(NO_CREST_IDS.has(44)).toBe(true);
    expect(NO_CREST_IDS.has(200)).toBe(false);
  });

  it('takes favourites out of their group and returns them when un-favourited', () => {
    const withFav = buildGroups(registry, new Set([200, 12])).groups;
    expect(withFav[0].rows.some((r) => r.entry.id === 200)).toBe(false);
    expect(withFav[1].rows.some((r) => r.entry.id === 12)).toBe(false);
    const total = (gs: typeof withFav) => gs.reduce((n, g) => n + g.rows.length, 0);
    expect(total(withFav)).toBe(46);
    expect(total(buildGroups(registry).groups)).toBe(48);
    // The next competition moves up into the visible rows.
    expect(withFav[0].rows[0].entry.id).toBe(39);
  });

  it('skips ids missing from the registry and reports ungrouped entries', () => {
    const small = new Map([
      [200, { id: 200 }],
      [99999, { id: 99999 }],
    ]);
    const { groups, ungrouped } = buildGroups(small);
    expect(groups[0].rows).toHaveLength(1);
    expect(ungrouped.map((e) => e.id)).toEqual([99999]);
  });

  it('shows 6 rows then "Show N more"; filtering and expanding show everything', () => {
    const { groups } = buildGroups(registry);
    const leagues = groups[0].rows;
    expect(visibleRows(leagues, false, false)).toMatchObject({
      hidden: leagues.length - GROUP_VISIBLE,
    });
    expect(visibleRows(leagues, false, false).shown).toHaveLength(6);
    expect(visibleRows(leagues, true, false).hidden).toBe(0);
    expect(visibleRows(leagues, false, true).shown).toHaveLength(leagues.length);
    expect(visibleRows(leagues.slice(0, 5), false, false).hidden).toBe(0);
  });

  it('with the sample favourites the Show more counts are 10, 4 and 13 (as in the proposal)', () => {
    const { groups } = buildGroups(registry, new Set([200, 12, 1]));
    const hidden = groups.map((g) => visibleRows(g.rows, false, false).hidden);
    expect(hidden).toEqual([10, 4, 13]);
  });

  it('filters by name without regard to case or accents', () => {
    expect(matchesFilter('Süper Lig', 'super')).toBe(true);
    expect(matchesFilter('Premier League', 'PREMIER')).toBe(true);
    expect(matchesFilter('LaLiga', 'liga ')).toBe(true);
    expect(matchesFilter('LaLiga', 'bundes')).toBe(false);
    expect(matchesFilter('anything', '')).toBe(true);
    // Arabic: a search without the hamza still finds the name.
    expect(matchesFilter('الدوري الإنجليزي الممتاز', 'الانجليزي')).toBe(true);
    expect(matchesFilter('الدوري الإنجليزي الممتاز', 'الدوري')).toBe(true);
  });
});

describe('first-visit suggestions', () => {
  it('Morocco, or an Arabic or French page, gets Botola Pro, CAF Champions League, World Cup', () => {
    expect(suggestedCompetitionIds('en', 'MA')).toEqual([...MOROCCO_SET]);
    expect(suggestedCompetitionIds('ar', null)).toEqual([...MOROCCO_SET]);
    expect(suggestedCompetitionIds('fr', 'FR')).toEqual([...MOROCCO_SET]);
    expect([...MOROCCO_SET]).toEqual([200, 12, 1]);
  });
  it('anyone else gets the top three of the Leagues order', () => {
    expect(suggestedCompetitionIds('en', 'GB')).toEqual([...DEFAULT_SET]);
    expect(suggestedCompetitionIds('en', undefined)).toEqual([...DEFAULT_SET]);
  });
});
