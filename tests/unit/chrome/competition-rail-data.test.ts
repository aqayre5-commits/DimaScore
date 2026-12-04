import { describe, expect, it } from 'vitest';
import {
  buildCompetitionRail,
  matchesRailSearch,
} from '@/components/match/centre/competition-rail-data';
import { getCupContent } from '@/lib/constants/cup-content';
import type { Locale } from '@/lib/i18n/config';
import ar from '@/lib/i18n/messages/ar.json';
import en from '@/lib/i18n/messages/en.json';
import fr from '@/lib/i18n/messages/fr.json';

const labels = { ar: ar.megaMenu, en: en.megaMenu, fr: fr.megaMenu };

function coveredCompetition(id: number, countryCode: string | null, type: 'League' | 'Cup') {
  return {
    id,
    countryCode,
    type,
    name: {},
    slug: `provider-${id}`,
    logo: null,
    status: null,
    hasFixture: false,
  };
}

const covered = [
  coveredCompetition(200, 'MA', 'League'),
  coveredCompetition(201, 'MA', 'League'),
  coveredCompetition(39, 'GB-ENG', 'League'),
  coveredCompetition(140, 'ES', 'League'),
  coveredCompetition(186, 'DZ', 'League'),
  coveredCompetition(61, 'FR', 'League'),
  coveredCompetition(44, 'GB-ENG', 'League'),
  coveredCompetition(822, 'MA', 'Cup'),
  coveredCompetition(12, 'MA', 'Cup'), // The provider can report a continental cup's host.
  coveredCompetition(2, null, 'Cup'),
  coveredCompetition(45, 'GB-ENG', 'Cup'),
  coveredCompetition(143, 'ES', 'Cup'),
  coveredCompetition(922, 'MA', 'Cup'),
  coveredCompetition(31, null, 'Cup'),
  { ...coveredCompetition(32, null, 'Cup'), hasFixture: true },
  coveredCompetition(999999, 'MA', 'League'), // No registered public competition page.
];

const hubs = [
  { code: 'MA', name: 'Morocco', flagUrl: '/flags/ma.svg' },
  { code: 'SN', name: 'Senegal', flagUrl: '/flags/sn.svg' },
];

const catalogue = (locale: Locale = 'en') => buildCompetitionRail(locale, covered, hubs, labels);

describe('shared competition rail data', () => {
  it('ranks the approved English Leagues and Cups first', () => {
    const [leagues, cups] = catalogue().groups;
    expect(leagues.id).toBe('leagues');
    expect(leagues.entries.slice(0, 4).map(({ label }) => label)).toEqual([
      'Botola Pro',
      'Premier League',
      'La Liga',
      'Algerian Ligue 1',
    ]);
    expect(cups.id).toBe('cups');
    expect(cups.entries.slice(0, 4).map(({ label }) => label)).toEqual([
      'Moroccan Throne Cup',
      'CAF Champions League',
      'UEFA Champions League',
      'FA Cup',
    ]);
  });

  it('fills unavailable shortlist slots with covered destinations', () => {
    const { groups } = buildCompetitionRail(
      'en',
      covered.filter(({ id }) => id !== 186 && id !== 2),
      hubs,
      labels,
    );
    expect(groups[0].entries.slice(0, 4).map(({ id }) => id)).toEqual([200, 39, 140, 61]);
    expect(groups[1].entries.slice(0, 4).map(({ id }) => id)).toEqual([822, 12, 45, 143]);
    const ids = groups.flatMap(({ entries }) => entries.map(({ id }) => id));
    expect(ids).not.toContain(999999);
    expect(ids).not.toContain(31);
    expect(ids).toContain(32);
  });

  it('keeps domestic coverage and published hubs independently discoverable', () => {
    const { countries, countriesHref, rankingsHref, groups } = catalogue();
    expect(countries.map(({ code }) => code)).toEqual(['MA', 'DZ', 'GB-ENG', 'FR', 'SN', 'ES']);
    const [morocco, algeria, england] = countries;
    expect(morocco.hubHref).toBe('/en/edition/maroc');
    expect(morocco.leagues.map(({ id }) => id)).toEqual([200, 201]);
    expect(morocco.cups.map(({ id }) => id)).toEqual([822]);
    expect(morocco.cups[0].href).toBe('/en/competition/morocco/coupe-du-trone');
    expect(groups.find(({ id }) => id === 'cups')?.entries.some(({ id }) => id === 12)).toBe(true);
    expect(algeria.hubHref).toBeUndefined();
    expect(england.leagues.map(({ id }) => id)).toContain(44);
    expect(countries.find(({ code }) => code === 'SN')).toMatchObject({
      hubHref: '/en/country/sn',
      leagues: [],
      cups: [],
    });
    expect(countriesHref).toBe('/en/countries');
    expect(rankingsHref).toBe('/en/countries#fifa-rankings');
  });

  it.each(['en', 'ar', 'fr'] as const)(
    'keeps identity, edition and aliases stable in %s',
    (locale) => {
      const { countries, groups } = catalogue(locale);
      const all = groups.flatMap(({ entries }) => entries);
      expect(new Set(all.map(({ id }) => id)).size).toBe(all.length);
      const wafcon = all.find(({ id }) => id === 922);
      expect(new URL(wafcon!.href, 'https://dimascore.invalid').pathname).toBe(
        new URL(getCupContent(922)!.urls[locale]).pathname,
      );
      for (const query of ['Throne Cup', 'coupe du trone', 'كأْس الْعَرْش']) {
        expect(
          all
            .filter(({ searchTerms }) => matchesRailSearch(query, searchTerms))
            .map(({ id }) => id),
        ).toEqual([822]);
      }
      expect(
        all.filter(({ searchTerms }) => matchesRailSearch('EPL', searchTerms)).map(({ id }) => id),
      ).toEqual([39]);
      expect(
        countries
          .filter(({ searchTerms }) => matchesRailSearch('Algerie', searchTerms))
          .map(({ code }) => code),
      ).toEqual(['DZ']);
      expect(countries[0].hubHref).toBe(`/${locale}/edition/maroc`);
    },
  );
});
