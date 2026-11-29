import { describe, expect, it } from 'vitest';
import { pickHomeTop, pickWithinCaps, type RankedItem } from '@/lib/top-matches/select';
import {
  composeCompetitionBox,
  composeMatchRelated,
  composeTeamTop,
} from '@/lib/top-matches/compose';
import type { Scored } from '@/lib/top-matches/score';
import { pickTopComingUp, type HomeFixture, type HomeTopCandidate } from '@/lib/home/model';

let n = 0;
const item = (p: Partial<RankedItem> = {}): RankedItem => {
  n += 1;
  return {
    id: n,
    competitionId: n,
    homeId: n * 10,
    awayId: n * 10 + 1,
    strong: true,
    far: false,
    ...p,
  };
};

describe('Home selection', () => {
  it('3 strong matches in 3 competitions give 3 cards, in rank order', () => {
    const l = [item(), item(), item(), item()];
    expect(pickHomeTop(l, () => true).map((i) => i.id)).toEqual(l.slice(0, 3).map((i) => i.id));
  });

  it('max 1 per competition: the next ranked match replaces a skipped one', () => {
    const a = item({ competitionId: 100 });
    const b = item({ competitionId: 100 }); // skipped
    const c = item();
    const d = item();
    expect(pickHomeTop([a, b, c, d], () => true).map((i) => i.id)).toEqual([a.id, c.id, d.id]);
  });

  it('2 cards when only 2 strong matches survive; the cap relaxes to 2 only to reach 2', () => {
    const a = item({ competitionId: 7 });
    const b = item({ competitionId: 7 });
    const c = item({ competitionId: 7 });
    // one competition only: the cap relaxes to 2 per competition, so 2 cards, never 3
    expect(pickHomeTop([a, b, c], () => true).map((i) => i.id)).toEqual([a.id, b.id]);
    const d = item();
    const e = item();
    expect(pickHomeTop([a, b, d, e], () => true)).toHaveLength(3); // cap 1 already reaches 3
  });

  it('max 2 per club', () => {
    const club = 5000;
    const a = item({ homeId: club });
    const b = item({ awayId: club });
    const c = item({ homeId: club }); // third match of the same club: skipped
    const d = item();
    const e = item();
    expect(pickHomeTop([a, b, c, d, e], () => true).map((i) => i.id)).toEqual([a.id, b.id, d.id]);
  });

  it('widens to the 7-day matches only when fewer than 2 strong ones are near', () => {
    const near = item();
    const far = item({ far: true });
    expect(pickHomeTop([near, far], () => true).map((i) => i.id)).toEqual([near.id, far.id]);
    const near2 = item();
    expect(pickHomeTop([near, near2, far], () => true).map((i) => i.id)).toEqual([
      near.id,
      near2.id,
    ]);
  });

  it('skips the hero and weak matches; fewer than 2 strong leaves the top-up to the caller', () => {
    const hero = item();
    const a = item();
    const weak = item({ strong: false });
    expect(pickHomeTop([hero, a, weak], (i) => i.id !== hero.id).map((i) => i.id)).toEqual([a.id]);
  });

  it('pickWithinCaps keeps rank order', () => {
    const l = [item(), item(), item()];
    expect(
      pickWithinCaps(l, { limit: 2, perCompetition: null, perClub: 2 }).map((i) => i.id),
    ).toEqual([l[0].id, l[1].id]);
  });
});

const sc = (id: number, total: number, p: Partial<Scored> = {}): Scored => ({
  id,
  competitionId: 1,
  homeId: id * 10,
  awayId: id * 10 + 1,
  kickoffMs: id,
  live: false,
  featured: false,
  total,
  significance: total,
  parts: { club: 0, derby: 0, table: 0, morocco: 0, comp: 0, prox: 0 },
  ...p,
});

describe('competition, team and match boxes', () => {
  it('competition: 2 from the competition + 1 from elsewhere, shown by score', () => {
    const box = composeCompetitionBox(
      [sc(1, 52), sc(2, 44), sc(3, 30)],
      [sc(9, 60, { competitionId: 2 }), sc(8, 58, { competitionId: 3 })],
    );
    expect(box.map((s) => s.id)).toEqual([9, 1, 2]);
  });

  it('competition: with fewer than 2 of its own, the free slots go to other competitions', () => {
    const box = composeCompetitionBox(
      [sc(1, 20)],
      [
        sc(9, 60, { competitionId: 2 }),
        sc(8, 58, { competitionId: 3 }),
        sc(7, 40, { competitionId: 4 }),
      ],
    );
    expect(box.map((s) => s.id)).toEqual([9, 8, 1]);
  });

  it('team: strong matches that do not involve the team, its league first', () => {
    const own = sc(1, 80, { homeId: 55 });
    const league = sc(2, 30, { competitionId: 7 });
    const other = sc(3, 70, { competitionId: 8 });
    const weak = sc(4, 5, { competitionId: 7 });
    expect(composeTeamTop([own, other, league, weak], 55, 7).map((s) => s.id)).toEqual([3, 2]);
    expect(composeTeamTop([own, other], 55, null).map((s) => s.id)).toEqual([3]);
  });

  it('match: each team’s next game, then the same competition, then anywhere; never this match', () => {
    const next = [sc(11, 20), sc(12, 18)];
    const comp = [sc(1, 50), sc(2, 40)];
    const any = [sc(3, 90)];
    expect(composeMatchRelated(next, comp, any, 1).map((s) => s.id)).toEqual([2, 11, 12]);
    expect(composeMatchRelated([], comp, any, 99).map((s) => s.id)).toEqual([3, 1, 2]);
  });
});

describe('Home box in the page model', () => {
  const NOW = new Date('2026-11-28T22:29:00Z');
  const team = (id: number) => ({
    id,
    slug: `t${id}`,
    name: { en: `T${id}` },
    shortName: { en: `T${id}` },
    code: null,
    countryCode: null,
    logoUrl: null,
    isNational: false,
  });
  const fx = (id: number, hours: number, competitionId = id): HomeFixture => ({
    id,
    competitionId,
    seasonYear: 2026,
    minute: null,
    round: null,
    roundNumber: null,
    kickoffAt: new Date(NOW.getTime() + hours * 3_600_000),
    statusCode: 'NS',
    homeTeamId: id * 10,
    awayTeamId: id * 10 + 1,
    homeScore: null,
    awayScore: null,
    homeScoreHt: null,
    awayScoreHt: null,
    homeScorePen: null,
    awayScorePen: null,
    venueId: null,
    venue: null,
    homeTeam: team(id * 10),
    awayTeam: team(id * 10 + 1),
  });
  const cand = (f: HomeFixture, strong = true): HomeTopCandidate => ({
    fixture: f,
    item: {
      id: f.id,
      competitionId: f.competitionId,
      homeId: f.homeTeamId!,
      awayId: f.awayTeamId!,
      strong,
      far: false,
    },
  });

  it('shows the ranked order, not the kick-off order, and leaves the hero out', () => {
    const hero = fx(1, 2);
    const late = fx(2, 30);
    const early = fx(3, 5);
    const mid = fx(4, 12);
    const out = pickTopComingUp(
      [cand(hero), cand(late), cand(early), cand(mid)],
      [hero, late, early, mid],
      '2026-11-28',
      hero.id,
      NOW,
    );
    expect(out.map((f) => f.id)).toEqual([2, 3, 4]);
  });

  it('without a ranking it is the old two-card box', () => {
    const a = fx(1, 2);
    const b = fx(2, 5);
    const c = fx(3, 30);
    const out = pickTopComingUp(undefined, [a, b, c], '2026-11-29', null, NOW);
    expect(out.length).toBeLessThanOrEqual(2);
  });

  it('tops up by kick-off when fewer than 2 strong matches remain', () => {
    const strong = fx(1, 30);
    const filler = fx(2, 3);
    const out = pickTopComingUp([cand(strong)], [strong, filler], '2026-11-29', null, NOW);
    expect(out.map((f) => f.id).sort()).toEqual([1, 2]);
  });

  it('drops a match that has kicked off since the ranking was made', () => {
    const a = fx(1, 30);
    const b = fx(2, 31);
    const c = fx(3, 32);
    const started = { ...a, statusCode: '1H' };
    const out = pickTopComingUp(
      [cand(a), cand(b), cand(c)],
      [started, b, c],
      '2026-11-29',
      null,
      NOW,
    );
    expect(out.map((f) => f.id)).toEqual([2, 3]);
  });
});
