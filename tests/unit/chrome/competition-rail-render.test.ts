import { createElement, type ComponentProps, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CompetitionCategoryList,
  CompetitionFavourites,
  CompetitionRail,
} from '@/components/match/centre/CompetitionRail';
import type { CompetitionRailProps } from '@/components/match/centre/competition-rail-data';
import en from '@/lib/i18n/messages/en.json';

const followedComps = vi.hoisted(() => new Set<number>());

const state = vi.hoisted(() => ({
  mode: 'type' as 'type' | 'country',
  countryCode: null as string | null,
  searches: { type: '', country: '' },
  expanded: {},
}));

vi.mock('@/hooks/useFollows', () => ({
  useFollows: () => ({ followedComps }),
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

function renderWithIntl(children: ReactNode) {
  const intlProps: ComponentProps<typeof NextIntlClientProvider> = {
    locale: 'en',
    timeZone: 'UTC',
    messages: { matchCentre: { rail: en.matchCentre.rail } },
    children,
  };

  return renderToStaticMarkup(createElement(NextIntlClientProvider, intlProps));
}

function renderRail(inSheet = false) {
  return renderWithIntl(createElement(CompetitionRail, { ...props, inSheet }));
}

describe('shared competition rail navigation', () => {
  beforeEach(() => {
    state.mode = 'type';
    state.countryCode = null;
    state.searches = { type: '', country: '' };
  });

  it('shows both default groups and marks the current competition on a tracker subpage', () => {
    const rail = renderRail();
    expect(rail).toContain('href="' + botola.href + '"');
    expect(rail).toContain('href="' + throneCup.href + '"');
    expect(rail).toMatch(
      /<a[^>]*aria-current="location"[^>]*href="\/en\/competition\/england\/premier-league"/,
    );
  });

  it.each([false, true])('omits utility shortcuts in the rail (sheet=%s)', (inSheet) => {
    const rail = renderRail(inSheet);
    expect(rail).not.toContain('href="/en"');
    expect(rail).not.toContain('Favourites');
    expect(rail).toContain('By type');
    expect(rail).toContain('By country');
  });

  it('shows a full chosen category independently of the shared browse state', () => {
    const moreEntries = Array.from({ length: 3 }, (_, i) => ({
      id: i + 900,
      label: 'League ' + (i + 1),
      href: '/en/competition/morocco/league-' + (i + 1),
      logo: null,
      searchTerms: [],
    }));
    const groups = [
      { id: 'leagues' as const, entries: [...props.groups[0].entries, ...moreEntries] },
      props.groups[1],
    ];
    state.mode = 'country';
    state.countryCode = 'MA';
    state.searches.type = 'unrelated';
    const list = renderWithIntl(
      createElement(CompetitionCategoryList, { groups, category: 'leagues' }),
    );

    expect(list).toContain('data-rail-category="leagues"');
    expect(list).toContain('aria-label="Find a competition"');
    expect(list).toContain('href="' + moreEntries[2].href + '"');
    expect(list).toMatch(
      /<a[^>]*aria-current="location"[^>]*href="\/en\/competition\/england\/premier-league"/,
    );
    expect(list).not.toContain(throneCup.href);
    expect(list).not.toContain('By country');
    expect(list).not.toContain('<h2');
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

describe('standalone competition favourites', () => {
  beforeEach(() => followedComps.clear());

  it('preserves the saved order and ignores unavailable competitions', () => {
    followedComps.add(822).add(99999).add(200);
    const saved = renderWithIntl(createElement(CompetitionFavourites, { groups: props.groups }));
    expect(saved).toContain('data-competition-favourites');
    expect(saved).toContain('aria-label="Favourites"');
    expect(saved).not.toContain('99999');
    expect(saved).not.toContain('Premier League');
    expect(saved.indexOf(throneCup.label)).toBeLessThan(saved.indexOf(botola.label));
  });

  it('shows the existing empty state when no saved competition is available', () => {
    followedComps.add(99999);
    const saved = renderWithIntl(createElement(CompetitionFavourites, { groups: props.groups }));
    expect(saved).toContain('No saved competitions');
    expect(saved).not.toContain('href=');
  });
});
