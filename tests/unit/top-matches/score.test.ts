import { describe, expect, it } from 'vitest';
import golden from './golden.json';
import { CLUB_PRESTIGE, clubTier, derbyLevel, nationTier } from '@/lib/constants/match-magnitude';
import {
  compareScored,
  indexStandings,
  isScorable,
  rankScored,
  scoreFixture,
  stageBoost,
  toRankedItem,
  type ScoreContext,
  type ScoreInput,
  type Scored,
  type TeamStanding,
} from '@/lib/top-matches/score';
import { pickHomeTop } from '@/lib/top-matches/select';

/**
 * Golden: the 76 upcoming fixtures of the next 72 hours as captured from dimascore.ma on
 * 28 Nov 2026, 22:29 UTC (top-matches-2026-11/src/live-*.json). Expected numbers come from the
 * proposal's scorer (src/golden.py), not from this code.
 */
const NOW = new Date(golden.now);
const standings = new Map<string, Map<number, TeamStanding>>(
  Object.entries(golden.standings).map(([k, rows]) => [k, indexStandings(rows)]),
);
const lions = new Map(Object.entries(golden.lions).map(([k, v]) => [Number(k), v as number]));
const ctx: ScoreContext = { now: NOW, standings, lions };
const inputs: ScoreInput[] = golden.fixtures.map((f) => ({
  ...f,
  kickoffAt: new Date(f.kickoffAt),
}));
const scored = inputs.map((f) => scoreFixture(f, ctx));

describe('golden capture, 28 Nov 2026 22:29 UTC', () => {
  it('has the 76 candidates of the proposal', () => {
    expect(golden.candidates).toBe(76);
    expect(inputs.every((f) => isScorable(f, NOW))).toBe(true);
  });

  it('scores every fixture exactly as the proposal scorer does, factor by factor', () => {
    for (const s of scored) {
      const want = (golden.expected as Record<string, { total: number; parts: object }>)[s.id];
      expect({ id: s.id, total: s.total, parts: s.parts }).toEqual({
        id: s.id,
        total: want.total,
        parts: want.parts,
      });
    }
  });

  it('puts the worked examples on top: 60, 52, 44, 32', () => {
    const top = rankScored(scored).slice(0, 4);
    expect(top.map((s) => s.total)).toEqual([60, 52, 44, 32]);
    const name = (s: Scored) => {
      const f = inputs.find((i) => i.id === s.id)!;
      return `${f.home.nameEn} v ${f.away.nameEn}`;
    };
    expect(top.map(name)).toEqual([
      'Beşiktaş v Galatasaray',
      'Arsenal v Manchester City',
      'Everton v Liverpool',
      'Borussia Dortmund v Bayer Leverkusen',
    ]);
  });

  it('Home box: 3 cards, max 1 per competition, in score order', () => {
    const items = rankScored(scored).map((s) => toRankedItem(s, NOW.getTime()));
    const picked = pickHomeTop(items, () => true);
    expect(picked.map((i) => i.id)).toEqual(golden.homeTop3);
    // Everton v Liverpool (44) is skipped: Arsenal v Man City already holds the Premier League slot.
    const everton = inputs.find((f) => f.home.nameEn === 'Everton')!;
    expect(picked.some((i) => i.id === everton.id)).toBe(false);
  });

  it('the six clubs the proposal found missing from the tier table are not guessed', () => {
    const ids = new Map<string, number>();
    for (const f of inputs) for (const t of [f.home, f.away]) ids.set(t.nameEn, t.id);
    for (const n of ['Bayer Leverkusen', 'Everton', 'Lyon', 'Monaco', 'Simba', 'Orlando Pirates']) {
      expect(ids.has(n), n).toBe(true);
      expect(clubTier(ids.get(n)!), n).toBeNull();
    }
  });
});

describe('tables', () => {
  it('every club of the existing derby list is in the tier table; the 3 proposed pairs are flagged', () => {
    // The proposed Merseyside pair uses Everton (45), which is not tiered yet: that is the point.
    expect(clubTier(45)).toBeNull();
    for (const [a, b] of [
      [976, 968],
      [968, 969],
      [541, 529],
      [50, 33],
      [645, 611],
    ])
      expect(CLUB_PRESTIGE[a] && CLUB_PRESTIGE[b]).toBeTruthy();
  });

  it('derby 20 for same city or area, rivalry 14 for the national ones; no other pair', () => {
    expect(derbyLevel(976, 968)).toBe('derby'); // Casablanca
    expect(derbyLevel(968, 976)).toBe('derby'); // order does not matter
    expect(derbyLevel(40, 33)).toBe('rivalry'); // Liverpool v Man United
    expect(derbyLevel(541, 529)).toBe('rivalry'); // El Clásico
    expect(derbyLevel(157, 165)).toBe('rivalry');
    expect(derbyLevel(85, 81)).toBe('rivalry');
    expect(derbyLevel(1577, 1040)).toBe('rivalry');
    expect(derbyLevel(45, 40)).toBe('derby'); // proposed: Merseyside
    expect(derbyLevel(549, 645)).toBe('derby'); // proposed: Beşiktaş–Galatasaray
    expect(derbyLevel(549, 611)).toBe('derby'); // proposed: Beşiktaş–Fenerbahçe
    expect(derbyLevel(42, 49)).toBeNull();
  });

  it('nation tiers follow the FIFA rank, unknown countries get none', () => {
    expect(nationTier('MA')).toBe('S'); // top 10 in the snapshot
    expect(nationTier('ZZ')).toBeNull();
    expect(nationTier(null)).toBeNull();
  });

  it('stage points', () => {
    expect(stageBoost('Final')).toBe(8);
    expect(stageBoost('Semi-finals')).toBe(6);
    expect(stageBoost('Quarter-finals')).toBe(4);
    expect(stageBoost('Round of 16')).toBe(2);
    expect(stageBoost('Round of 32')).toBe(1);
    expect(stageBoost('3rd Place Final')).toBe(5);
    expect(stageBoost('Final Qualifying Round')).toBe(0);
    expect(stageBoost('Regular Season - 12')).toBe(0);
    expect(stageBoost(null)).toBe(0);
  });
});

function input(p: Partial<ScoreInput> & { id: number }): ScoreInput {
  return {
    competitionId: 999,
    competitionType: 'Cup',
    seasonYear: 2026,
    round: null,
    kickoffAt: new Date(NOW.getTime() + 36 * 3_600_000),
    statusCode: 'NS',
    home: { id: 1, countryCode: null, isNational: false, nameEn: 'One' },
    away: { id: 2, countryCode: null, isNational: false, nameEn: 'Two' },
    ...p,
  };
}
const empty: ScoreContext = { now: NOW, standings: new Map(), lions: new Map() };

describe('factors', () => {
  it('youth national sides get no FIFA-rank weight, senior sides do', () => {
    const nat = (id: number, nameEn: string) => ({
      id,
      countryCode: 'MA',
      isNational: true,
      nameEn,
    });
    const youth = scoreFixture(
      input({ id: 1, home: nat(1, 'Morocco U17'), away: nat(2, 'Spain U17') }),
      empty,
    );
    const seniorSide = scoreFixture(
      input({ id: 2, home: nat(1, 'Morocco'), away: { ...nat(2, 'Spain'), countryCode: 'ES' } }),
      empty,
    );
    expect(youth.parts.club).toBe(0);
    expect(seniorSide.parts.club).toBeGreaterThan(0);
  });

  it('a Moroccan senior national side is worth 15, a youth side 8, Lions abroad add 2 each (max 8, total 15)', () => {
    const ma = (nameEn: string) => ({ id: 1, countryCode: 'MA', isNational: true, nameEn });
    expect(scoreFixture(input({ id: 1, home: ma('Morocco') }), empty).parts.morocco).toBe(15);
    expect(scoreFixture(input({ id: 1, home: ma('Morocco U17') }), empty).parts.morocco).toBe(8);
    const club = { id: 7, countryCode: 'ES', isNational: false, nameEn: 'Getafe' };
    const withLions: ScoreContext = { ...empty, lions: new Map([[5, 6]]) };
    expect(scoreFixture(input({ id: 5, home: club }), withLions).parts.morocco).toBe(8);
    const botola = { id: 8, countryCode: 'MA', isNational: false, nameEn: 'Club' };
    expect(scoreFixture(input({ id: 5, home: botola }), empty).parts.morocco).toBe(4);
    expect(
      scoreFixture(input({ id: 5, home: botola, competitionId: 12 }), empty).parts.morocco,
    ).toBe(10);
  });

  it('table stakes: league only, same group, both teams with 5 games played', () => {
    const rows = (a: number, b: number) =>
      indexStandings([
        { teamId: 1, groupLabel: 'L', rank: a, points: 30, played: 12, description: null },
        { teamId: 2, groupLabel: 'L', rank: b, points: 29, played: 12, description: null },
        ...Array.from({ length: 16 }, (_, i) => ({
          teamId: 100 + i,
          groupLabel: 'L',
          rank: 3 + i,
          points: 10,
          played: 12,
          description: null,
        })),
      ]);
    const ctx2 = (a: number, b: number): ScoreContext => ({
      ...empty,
      standings: new Map([['999:2026', rows(a, b)]]),
    });
    const league = (a: number, b: number, type = 'League') =>
      scoreFixture(input({ id: 1, competitionType: type }), ctx2(a, b)).parts.table;
    expect(league(1, 3)).toBe(20); // title race
    expect(league(2, 6)).toBe(12); // top of the table
    expect(league(3, 5)).toBe(6); // close, both in the top 6 (29 v 30 points)
    expect(league(17, 18)).toBe(12); // relegation battle
    expect(league(9, 12)).toBe(0);
    expect(league(1, 3, 'Cup')).toBe(0);
    // fewer than 5 played → nothing
    const young = new Map([
      [
        '999:2026',
        indexStandings([
          { teamId: 1, groupLabel: 'L', rank: 1, points: 9, played: 3, description: null },
          { teamId: 2, groupLabel: 'L', rank: 2, points: 7, played: 3, description: null },
        ]),
      ],
    ]);
    expect(
      scoreFixture(input({ id: 1, competitionType: 'League' }), { ...empty, standings: young })
        .parts.table,
    ).toBe(0);
  });

  it('proximity: live 10, within 3 h 9, same day 7, tomorrow 4', () => {
    const at = (h: number, statusCode = 'NS') =>
      scoreFixture(
        input({ id: 1, statusCode, kickoffAt: new Date(NOW.getTime() + h * 3_600_000) }),
        empty,
      ).parts.prox;
    expect(at(-1, '1H')).toBe(10);
    expect(at(2)).toBe(9);
    expect(at(0.5 + 3)).toBeLessThanOrEqual(7);
    expect(at(8)).toBe(4);
    expect(at(24 * 6)).toBe(0);
  });

  it('left out: finished, postponed, a past kick-off still marked NS', () => {
    const base = { kickoffAt: new Date(NOW.getTime() + 3_600_000) };
    expect(isScorable(input({ id: 1, ...base }), NOW)).toBe(true);
    for (const statusCode of ['FT', 'PST', 'CANC', 'ABD', 'AET'])
      expect(isScorable(input({ id: 1, ...base, statusCode }), NOW)).toBe(false);
    expect(isScorable(input({ id: 1, kickoffAt: new Date(NOW.getTime() - 3_600_000) }), NOW)).toBe(
      false,
    );
    expect(
      isScorable(
        input({ id: 1, statusCode: '2H', kickoffAt: new Date(NOW.getTime() - 3_600_000) }),
        NOW,
      ),
    ).toBe(true);
  });
});

describe('order and tie-breaks', () => {
  const s = (p: Partial<Scored> & { id: number }): Scored => ({
    competitionId: 1,
    homeId: p.id * 2,
    awayId: p.id * 2 + 1,
    kickoffMs: 1000,
    live: false,
    featured: false,
    total: 20,
    significance: 10,
    parts: { club: 0, derby: 0, table: 0, morocco: 0, comp: 0, prox: 0 },
    ...p,
  });
  const ids = (l: Scored[]) => rankScored(l).map((x) => x.id);

  it('score descending, then live first, then significance, then kick-off, then id', () => {
    expect(ids([s({ id: 1, total: 20 }), s({ id: 2, total: 30 })])).toEqual([2, 1]);
    expect(ids([s({ id: 1 }), s({ id: 2, live: true })])).toEqual([2, 1]);
    expect(ids([s({ id: 1, significance: 5 }), s({ id: 2, significance: 9 })])).toEqual([2, 1]);
    expect(ids([s({ id: 1, kickoffMs: 5 }), s({ id: 2, kickoffMs: 3 })])).toEqual([2, 1]);
    expect(ids([s({ id: 9 }), s({ id: 4 })])).toEqual([4, 9]);
  });

  it('the editor pin (is_featured) takes slot 1, whatever it scores', () => {
    expect(ids([s({ id: 1, total: 60 }), s({ id: 2, total: 10, featured: true })])[0]).toBe(2);
  });

  it('is the same order whichever way the input arrives', () => {
    const l = [1, 2, 3, 4, 5].map((id) => s({ id, total: id % 2 ? 20 : 30 }));
    expect(ids(l)).toEqual(ids(l.slice().reverse()));
    expect(l.slice().sort(compareScored).length).toBe(5);
  });
});
