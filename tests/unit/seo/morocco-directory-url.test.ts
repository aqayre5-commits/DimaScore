import { describe, expect, it } from 'vitest';
import {
  moroccoDirectoryHref,
  moroccoDirectorySelection,
  moroccoDirectoryView,
  moroccoEditionHref,
} from '@/lib/seo/morocco-edition-url';

describe('Morocco directory URLs', () => {
  it('opens the base directory and its explicit views without changing the canonical', () => {
    expect(moroccoDirectoryView({})).toBe('overview');
    expect(moroccoDirectoryView({ view: 'teams', tab: 'results' })).toBe('teams');
    expect(moroccoDirectoryHref('ar', 'overview')).toBe(moroccoEditionHref('ar'));
    expect(moroccoDirectoryHref('fr', 'competitions')).toBe('/fr/edition/maroc?view=competitions');
  });

  it.each([
    ['fixtures', 'upcoming'],
    ['results', 'results'],
    ['live', 'live'],
  ])('handles the original %s match-tab deep link', (tab, status) => {
    expect(moroccoDirectoryView({ tab })).toBe('matches');
    expect(moroccoDirectorySelection({ tab })).toEqual({ status });
  });

  it('preserves day and covered squad selection in the locale URL', () => {
    const selected = moroccoDirectorySelection({ tab: 'results', squad: '31', day: '2026-11-23' });
    expect(selected).toEqual({ status: 'results', squad: 31, day: '2026-11-23' });
    expect(moroccoDirectoryHref('fr', 'matches', selected)).toBe(
      '/fr/edition/maroc?view=matches&tab=results&squad=31&day=2026-11-23',
    );
  });

  it('discards repeated parameters, impossible dates and unsupported IDs', () => {
    expect(
      moroccoDirectorySelection({ tab: ['live', 'results'], day: '2026-02-29', squad: '-1' }),
    ).toEqual({ status: 'upcoming' });
    expect(moroccoDirectorySelection({ squad: '9007199254740992', day: ['2026-11-23'] })).toEqual({
      status: 'upcoming',
    });
  });
});
