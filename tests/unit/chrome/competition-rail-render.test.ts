import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CompetitionRail } from '@/components/match/centre/CompetitionRail';
import type { CompetitionRailProps } from '@/components/match/centre/competition-rail-data';
import en from '@/lib/i18n/messages/en.json';

const state = vi.hoisted(() => ({
  mode: 'type' as 'type' | 'country',
  countryCode: null as string | null,
  searches: { type: '', country: '' },
  expanded: {},
  favouritesOpen: false,
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/en/competition/england/premier-league/tracker',
}));
vi.mock('@/components/match/centre/competition-rail-state', () => ({
  useCompetitionRailState: () => state,
  updateCompetitionRail: vi.fn(),
}));

const botola = {
  id: 200,
  label: 'Botola Pro',
  href: '/en/competition/morocco/botola-pro',
  logo: null,
  searchTerms: [],
};
const throneCup = {
  id: 822,
  label: 'Moroccan Throne Cup',
  href: '/en/competition/morocco/throne-cup',
  logo: null,
  searchTerms: [],
};
const props: CompetitionRailProps = {
  homeHref: '/en',
  countriesHref: '/en/countries',
  rankingsHref: '/en/countries#fifa-rankings',
  groups: [
    {
      id: 'leagues',
      entries: [
        botola,
        {
          id: 39,
          label: 'Premier League',
          href: '/en/competition/england/premier-league',
          logo: null,
          searchTerms: [],
        },
      ],
    },
    { id: 'cups', entries: [throneCup] },
  ],
  countries: [
    {
      code: 'MA',
      label: 'Morocco',
      flag: '/flags/ma.svg',
      hubHref: '/en/edition/maroc',
      leagues: [botola],
      cups: [throneCup],
      searchTerms: ['Morocco', 'Maroc'],
    },
  ],
};

function renderRail(inSheet = false) {
  const intlProps: ComponentProps<typeof NextIntlClientProvider> = {
    locale: 'en',
    timeZone: 'UTC',
    messages: { matchCentre: { rail: en.matchCentre.rail } },
    children: createElement(CompetitionRail, { ...props, inSheet }),
  };

  return renderToStaticMarkup(createElement(NextIntlClientProvider, intlProps));
}

describe('shared competition rail navigation', () => {
  beforeEach(() => {
    state.mode = 'type';
    state.countryCode = null;
  });

  it('shows both default groups and marks the current competition on a tracker subpage', () => {
    const rail = renderRail();
    expect(rail).toContain('href="' + botola.href + '"');
    expect(rail).toContain('href="' + throneCup.href + '"');
    expect(rail).toMatch(
      /<a[^>]*aria-current="location"[^>]*href="\/en\/competition\/england\/premier-league"/,
    );
  });

  it('offers a local country button and renders destination links only in the country detail', () => {
    state.mode = 'country';
    const countries = renderRail();
    expect(countries).toMatch(/<button[^>]*type="button"[^>]*data-rail-country="MA"/);
    expect(countries).not.toContain('href="/en/edition/maroc"');
    expect(countries).not.toContain('href="' + throneCup.href + '"');

    state.countryCode = 'MA';
    const detail = renderRail(true);
    expect(detail).toContain('Back to countries');
    expect(detail).toContain('href="' + throneCup.href + '"');
    expect(detail).toContain('href="/en/edition/maroc"');
    expect(detail).toContain('Morocco football');
    expect(detail).not.toContain('data-rail-country="MA"');
    expect(detail).not.toContain('class="competition-rail-heading"');
  });
});
