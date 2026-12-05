import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { TickerStrip } from '@/components/chrome/TickerStrip';
import type { TickerFixture } from '@/lib/db/queries';
import ar from '@/lib/i18n/messages/ar.json';

vi.mock('@/hooks/useMounted', () => ({ useMounted: () => true }));
vi.mock('@/hooks/useLiveFixtures', () => ({ useLiveFixtures: () => new Map() }));

const team = (id: number, slug: string, en: string, ar: string) => ({
  id,
  slug,
  name: { en, ar },
  shortName: { en, ar },
  code: null,
  countryCode: null,
  isNational: false,
  logoUrl: null,
});

describe('Arabic ticker scores', () => {
  it.each(['2H', 'FT'])(
    'pairs each score with its team in both ticker copies (%s)',
    (statusCode) => {
      const fixture: TickerFixture = {
        id: 10,
        kickoffAt: new Date('2026-12-05T12:00:00Z'),
        statusCode,
        minute: 80,
        homeScore: 12,
        awayScore: 2,
        homeTeam: team(49, 'chelsea', 'Chelsea', 'تشيلسي'),
        awayTeam: team(40, 'liverpool', 'Liverpool', 'ليفربول'),
        competition: {
          id: 39,
          name: { en: 'Premier League' },
          logoUrl: null,
          slug: 'premier-league',
        },
        displayPriority: 1,
      };
      const intlProps: ComponentProps<typeof NextIntlClientProvider> = {
        locale: 'ar',
        timeZone: 'UTC',
        messages: ar,
        children: undefined,
      };
      const html = renderToStaticMarkup(
        createElement(
          QueryClientProvider,
          { client: new QueryClient() },
          createElement(
            NextIntlClientProvider,
            intlProps,
            createElement(TickerStrip, { locale: 'ar', fixtures: [fixture] }),
          ),
        ),
      );
      const score = '<bdi dir="ltr">12</bdi><span>–</span><bdi dir="ltr">2</bdi>';
      const sections = html.split('dir="rtl"').slice(1);
      expect(sections).toHaveLength(2);
      for (const cell of sections) {
        const home = cell.indexOf('>تشيلسي</span>');
        const away = cell.indexOf('>ليفربول</span>');
        expect(home).toBeGreaterThanOrEqual(0);
        expect(away).toBeGreaterThan(home);
        expect(cell.indexOf(score)).toBeGreaterThan(home);
        expect(cell.indexOf(score)).toBeLessThan(away);
      }
    },
  );
});
