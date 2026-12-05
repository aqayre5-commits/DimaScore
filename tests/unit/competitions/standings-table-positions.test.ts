import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { StandingsTable } from '@/components/league/template/CompetitionBits';
import { LeaguePhaseTable } from '@/components/league/template/LeaguePhase';
import type { StandingRow } from '@/lib/db/queries';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/hooks/useLiveFixtures', () => ({ useLiveFixtures: () => new Map() }));

const standings: StandingRow[] = [25, 23, 19, 17, 14, 14].map((points, index) => ({
  groupLabel: 'League',
  teamId: index + 1,
  team: null,
  rank: Math.min(index + 1, 5),
  rankEnd: index < 4 ? index + 1 : 6,
  played: 10,
  won: null,
  drawn: null,
  lost: null,
  goalsFor: null,
  goalsAgainst: null,
  goalDiff: index === 4 ? 2 : 1,
  points,
  description: index < 5 ? 'Champions League' : null,
  form: null,
  provisional: true,
}));

describe('visible standings positions', () => {
  it('shows consecutive positions and retains the scores and uncertain qualification', () => {
    const html = renderToStaticMarkup(
      createElement(StandingsTable, { standings, fixtures: [], locale: 'en', split: 'overall' }),
    );
    expect([...html.matchAll(/class="pos-n">(\d+)</g)].map(([, n]) => Number(n))).toEqual([
      1, 2, 3, 4, 5, 6,
    ]);
    expect(standings.slice(-2).map(({ rank, rankEnd, points }) => [rank, rankEnd, points])).toEqual(
      [
        [5, 6, 14],
        [5, 6, 14],
      ],
    );
    expect(html.match(/class="zone" style="background:#0b7a4b"/g)).toHaveLength(4);
  });

  it('leaves an unresolved group tie without a qualification colour across its cutoff', () => {
    const html = renderToStaticMarkup(
      createElement(LeaguePhaseTable, {
        standings,
        zones: [
          { from: 1, to: 5, key: 'r16' },
          { from: 6, to: 6, key: 'eliminated' },
        ],
        locale: 'en',
        observeLive: false,
      }),
    );
    expect(html).toContain('<td class="cup-pos">5</td>');
    expect(html).toContain('<td class="cup-pos">6</td>');
  });
});
