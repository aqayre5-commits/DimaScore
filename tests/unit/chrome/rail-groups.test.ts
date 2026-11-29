import { describe, expect, it } from 'vitest';
import {
  directoryEntries,
  groupRailEntries,
  railGroupOf,
  RAIL_GROUP_ORDER,
} from '@/lib/constants/competition-directory';
import { listCompetitionFormats } from '@/lib/competitions/formats';

const entries = (locale: 'en' | 'fr' | 'ar' = 'en') =>
  directoryEntries(locale).map((e) => ({ id: e.competitionId, label: e.labelKey }));

describe('rail Browse groups (type from the format registry)', () => {
  it('puts every visible competition in exactly one group, so nothing disappears', () => {
    const all = entries();
    const groups = groupRailEntries(all, 'en');
    const placed = groups.flatMap((g) => g.entries.map((e) => e.id));
    expect(placed).toHaveLength(all.length);
    expect(new Set(placed)).toEqual(new Set(all.map((e) => e.id)));
  });

  it('orders the groups Leagues, Cups, Tournaments, Qualifiers and drops empty ones', () => {
    const groups = groupRailEntries(entries(), 'en');
    expect(groups.map((g) => g.id)).toEqual(['leagues', 'cups', 'tournaments', 'qualifiers']);
    expect(groupRailEntries([{ id: 39, label: 'PL' }], 'en').map((g) => g.id)).toEqual(['leagues']);
    expect(RAIL_GROUP_ORDER[0]).toBe('leagues');
  });

  it('maps by the format kind: league, cups (domestic and continental club), tournaments, qualifiers', () => {
    expect(railGroupOf(200)).toBe('leagues'); // Botola Pro
    expect(railGroupOf(44)).toBe('leagues'); // women's league, still a league
    expect(railGroupOf(822)).toBe('cups'); // Coupe du Trône (domestic-cup)
    expect(railGroupOf(2)).toBe('cups'); // Champions League (league-phase-knockout)
    expect(railGroupOf(12)).toBe('cups'); // CAF Champions League
    expect(railGroupOf(1)).toBe('tournaments'); // World Cup (finals-tournament)
    expect(railGroupOf(6)).toBe('tournaments'); // AFCON
    expect(railGroupOf(5)).toBe('tournaments'); // Nations League (tiered-groups)
    expect(railGroupOf(29)).toBe('qualifiers'); // WC qualifiers Africa
  });

  it('does not guess: friendlies and ids with no format row go to Other', () => {
    expect(railGroupOf(10)).toBe('other');
    expect(railGroupOf(999999)).toBe('other');
  });

  it('every registered format kind has a group', () => {
    for (const f of listCompetitionFormats())
      expect(RAIL_GROUP_ORDER).toContain(railGroupOf(f.competitionId));
  });

  it('counts of the current registry: 17 leagues, 10 cups, 17 tournaments, 4 qualifiers', () => {
    const counts = Object.fromEntries(
      groupRailEntries(entries(), 'en').map((g) => [g.id, g.entries.length]),
    );
    expect(counts).toEqual({ leagues: 17, cups: 10, tournaments: 17, qualifiers: 4 });
  });

  it('lists the editorial (popular) order first, then the rest A to Z', () => {
    const leagues = groupRailEntries(
      [
        { id: 186, label: 'Algeria' },
        { id: 200, label: 'Botola Pro' },
        { id: 39, label: 'Premier League' },
        { id: 202, label: 'Tunisia' },
        { id: 203, label: 'Super Lig' },
      ],
      'en',
    )[0].entries.map((e) => e.id);
    expect(leagues).toEqual([200, 39, 186, 203, 202]);
  });
});
