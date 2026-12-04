import { createElement, type ComponentProps, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import { CompetitionRail } from '@/components/match/centre/CompetitionRail';
import type { CompetitionRailProps } from '@/components/match/centre/competition-rail-data';
import en from '@/lib/i18n/messages/en.json';

vi.mock('next/navigation', () => ({
  usePathname: () => '/en/competition/england/premier-league/tracker',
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
const premier = {
  id: 39,
  label: 'Premier League',
  href: '/en/competition/england/premier-league',
  logo: null,
  searchTerms: [],
};
const props: CompetitionRailProps = {
  countriesHref: '/en/countries',
  openGroups: [
    { id: 'popular', entries: [botola, premier, throneCup] },
    { id: 'tournaments', entries: [] },
    { id: 'qualifiers', entries: [] },
    { id: 'womensClubs', entries: [] },
  ],
};

function renderWithIntl(children: ReactNode) {
  const intlProps: ComponentProps<typeof NextIntlClientProvider> = {
    locale: 'en',
    timeZone: 'UTC',
    messages: { matchCentre: { rail: en.matchCentre.rail } },
    children,
  };

  return renderToStaticMarkup(createElement(NextIntlClientProvider, intlProps));
}

describe('shared competition rail navigation', () => {
  it('places the competition destinations once in the approved open sequence', () => {
    const rail = renderWithIntl(createElement(CompetitionRail, props));
    const ordered = [
      'Popular competitions',
      'Tournaments',
      'Find a competition',
      'Qualifiers',
      'Women’s club competitions',
      'Country directory',
    ];
    const positions = ordered.map((label) => rail.indexOf(label));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    for (const entry of [botola, premier, throneCup]) {
      expect(rail.split('href="' + entry.href + '"')).toHaveLength(2);
    }
    expect(rail).toMatch(
      /<a[^>]*aria-current="location"[^>]*href="\/en\/competition\/england\/premier-league"/,
    );
    expect(rail).toMatch(
      /<\/div><a[^>]*data-rail-country-directory="true"[^>]*href="\/en\/countries"/,
    );
    expect(rail).not.toContain('By type');
    expect(rail).not.toContain('Favourites');
  });
});
