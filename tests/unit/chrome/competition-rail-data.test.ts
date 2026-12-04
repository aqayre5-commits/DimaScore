import { describe, expect, it } from 'vitest';
import {
  buildCompetitionRail,
  matchesRailSearch,
} from '@/components/match/centre/competition-rail-data';
import type { Locale } from '@/lib/i18n/config';
import ar from '@/lib/i18n/messages/ar.json';
import en from '@/lib/i18n/messages/en.json';
import fr from '@/lib/i18n/messages/fr.json';

const labels = { ar: ar.megaMenu, en: en.megaMenu, fr: fr.megaMenu };

const catalogue = (locale: Locale = 'en') => buildCompetitionRail(locale, [], labels);

describe('shared competition rail data', () => {
  it('keeps all 48 approved rail destinations in order without waiting for logo coverage', () => {
    const { openGroups, countriesHref } = buildCompetitionRail('en', [], labels);
    expect(openGroups.map(({ id, entries }) => [id, entries.map((entry) => entry.id)])).toEqual([
      [
        'popular',
        [
          200, 39, 140, 307, 12, 2, 822, 20, 186, 233, 202, 61, 78, 135, 201, 203, 301, 45, 143, 3,
          848,
        ],
      ],
      ['tournaments', [6, 1, 922, 8, 15, 4, 538, 973, 1015, 490, 587, 9, 5, 480, 524, 950, 920]],
      ['qualifiers', [29, 36, 953, 960]],
      ['womensClubs', [44, 142, 82, 139, 525, 1191]],
    ]);
    expect(countriesHref).toBe('/en/countries');
  });

  it.each(['en', 'ar', 'fr'] as const)(
    'keeps identity, edition and aliases stable in %s',
    (locale) => {
      const { openGroups, countriesHref } = catalogue(locale);
      const approved = openGroups.flatMap(({ entries }) => entries);
      expect(new Set(approved.map(({ href }) => href)).size).toBe(48);
      expect(countriesHref).toBe(`/${locale}/countries`);
      const search = (query: string) =>
        approved.filter(({ searchTerms }) => matchesRailSearch(query, searchTerms));
      expect(search('Botola').map(({ id }) => id)).toEqual([200, 201]);
      expect(search('Botola Morocco').map(({ id }) => id)).toEqual([200, 201]);
      expect(search('UWCL').map(({ id }) => id)).toEqual([525]);
      expect(search('Algerie').map(({ id }) => id)).toEqual([186]);
      expect(search('WAFCON').map(({ id }) => id)).toEqual([922]);
      if (locale === 'en') expect(search('WAFCON')[0].href).toBe('/en/competition/caf/wafcon-2024');
    },
  );
});
