import { describe, expect, it } from 'vitest';
import { pickWithinCaps } from '@/lib/top-matches/select';
import {
  composeCompetitionBox,
  composeMatchRelated,
  composeTeamTop,
} from '@/lib/top-matches/compose';
import type { Scored } from '@/lib/top-matches/score';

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
  it('keeps input rank order when applying competition and club caps', () => {
    const ranked = [sc(1, 55), sc(2, 53), sc(3, 45, { competitionId: 2 })];
    expect(
      pickWithinCaps(ranked, { limit: 2, perCompetition: 1, perClub: 2 }).map((s) => s.id),
    ).toEqual([1, 3]);
  });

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
