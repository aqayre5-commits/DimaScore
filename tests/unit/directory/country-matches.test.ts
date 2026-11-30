import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CountryDirectoryMatchCard } from '@/components/directory/CountryMatchCard';
import type { CountryDirectoryFixture } from '@/lib/directory/country';
import { countryFixturePhase, updatedCountryFixture } from '@/lib/directory/country-live';
import type { LiveFixturePatch } from '@/lib/realtime/live-types';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const now = Date.parse('2026-11-25T12:00:00Z');
const team = (id: number, slug: string, label: string, countryCode: string) => ({
  id,
  slug,
  name: { en: label },
  shortName: { en: label },
  countryCode,
  code: countryCode,
  isNational: true,
  logoUrl: null,
});
const fixture: CountryDirectoryFixture = {
  id: 901,
  homeTeamId: 31,
  awayTeamId: 10,
  homeTeam: team(31, 'morocco-31', 'Morocco', 'MA'),
  awayTeam: team(10, 'england-10', 'England', 'GB'),
  seasonYear: 2026,
  round: 'Final',
  roundNumber: null,
  kickoffAt: new Date(now - 60_000),
  statusCode: '2H',
  minute: 90,
  extraMinute: 5,
  liveRevision: 8,
  scoreRevision: 7,
  eventsRevision: 8,
  awaitingUpdate: true,
  venueId: null,
  venue: null,
  homeScore: 2,
  awayScore: 1,
  homeScoreHt: 1,
  awayScoreHt: 0,
  homeScorePen: null,
  awayScorePen: null,
  competitionId: 1,
  competition: {
    id: 1,
    name: { en: 'World Cup' },
    slug: 'world-cup',
    countryCode: null,
    logoUrl: null,
    displayPriority: 1,
  },
  competitionHref: '/en/competition/fifa/world-cup-2026',
  competitionLabel: 'World Cup',
  localDay: '2026-11-29',
  localKickoff: '19:00',
  squadIds: [31],
};
const patch: LiveFixturePatch = {
  id: 901,
  homeTeamId: 31,
  awayTeamId: 10,
  statusCode: 'FT',
  minute: 90,
  extraMinute: null,
  homeScore: 0,
  awayScore: 1,
  homeScorePen: null,
  awayScorePen: null,
  liveRevision: 9,
};

describe('Morocco directory matches', () => {
  it('accepts a newer score correction and leaves identity in place', () => {
    expect(updatedCountryFixture(fixture, { ...patch, liveRevision: 7 })).toBe(fixture);
    const corrected = updatedCountryFixture(fixture, patch);
    expect(corrected.statusCode).toBe('FT');
    expect(corrected.homeScore).toBe(0);
    expect(corrected.awaitingUpdate).toBe(false);
    expect(corrected.squadIds).toBe(fixture.squadIds);
  });

  it('does not classify a past scheduled kickoff as a completed result', () => {
    expect(countryFixturePhase({ ...fixture, statusCode: 'NS' }, now)).toBeNull();
    expect(
      countryFixturePhase({ ...fixture, statusCode: 'NS', kickoffAt: new Date(now + 1) }, now),
    ).toBe('upcoming');
    expect(countryFixturePhase(fixture, now)).toBe('live');
    expect(countryFixturePhase({ ...fixture, statusCode: 'Canc' }, now)).toBe('results');
  });

  it('renders the regulation zeroes separately from a reported penalty shootout', () => {
    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: new QueryClient() },
        createElement(CountryDirectoryMatchCard, {
          locale: 'en',
          fixture: {
            ...fixture,
            awaitingUpdate: false,
            statusCode: 'PEN',
            homeScore: 0,
            awayScore: 0,
            homeScorePen: 5,
            awayScorePen: 4,
          },
        }),
      ),
    );
    expect(html.indexOf('country-kick')).toBeLessThan(html.indexOf('country-game-teams'));
    expect(html).toMatch(/"country-score">0<small> \(5\)<\/small>/);
    expect(html).toMatch(/"country-score">0<small> \(4\)<\/small>/);
  });

  it('renders the loader-provided local kickoff without using the browser timezone', () => {
    const html = renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client: new QueryClient() },
        createElement(CountryDirectoryMatchCard, {
          locale: 'en',
          fixture: { ...fixture, awaitingUpdate: false, statusCode: 'NS', localKickoff: '22:05' },
        }),
      ),
    );
    expect(html).toMatch(/<time[^>]*><bdi>22:05<\/bdi><\/time>/);
  });
});
