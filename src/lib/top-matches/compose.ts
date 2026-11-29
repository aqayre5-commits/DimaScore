/**
 * Top matches: how the boxes of the competition, match and team pages are put together from
 * ranked candidates. Pure. Every box is shown in score order (compareScored).
 */
import { STRONG_MIN, pickWithinCaps } from './select';
import { compareScored, type Scored } from './score';

export const isStrong = (s: Scored) => s.total >= STRONG_MIN || s.featured;

const pairKey = (s: Scored) => [s.homeId, s.awayId].sort((a, b) => a - b).join('-');

/** Same pairing twice (a cup tie's two legs, say) is shown once, the better-ranked one. */
export function onePerPairing<T extends Scored>(ranked: readonly T[]): T[] {
  const seen = new Set<string>();
  return ranked.filter((s) => {
    const k = pairKey(s);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Competition page: 2 from this competition, 1 from elsewhere. `inCompetition` and `elsewhere`
 * are ranked, eligible and exclude the hero. With fewer than 2 in the competition the free slots go
 * to `elsewhere`, so the box still holds 3 when it can.
 */
export function composeCompetitionBox(
  inCompetition: readonly Scored[],
  elsewhere: readonly Scored[],
): Scored[] {
  const own = pickWithinCaps(onePerPairing(inCompetition), {
    limit: 2,
    perCompetition: null,
    perClub: 2,
  });
  const others = pickWithinCaps(elsewhere, {
    limit: 3 - own.length,
    perCompetition: 1,
    perClub: 2,
  });
  return [...own, ...others].sort(compareScored);
}

/**
 * Team page: up to 2 top matches besides the team's own next game. Strong matches only, none that
 * involve the team; the team's league first, then anywhere.
 */
export function composeTeamTop(
  ranked: readonly Scored[],
  teamId: number,
  leagueId: number | null,
): Scored[] {
  const free = ranked.filter((s) => isStrong(s) && s.homeId !== teamId && s.awayId !== teamId);
  const league = leagueId == null ? [] : free.filter((s) => s.competitionId === leagueId);
  const picked = pickWithinCaps(league, { limit: 2, perCompetition: null, perClub: 2 });
  if (picked.length < 2) {
    const rest = free.filter((s) => !picked.some((p) => p.id === s.id));
    const extra = pickWithinCaps([...picked, ...rest], {
      limit: 2,
      perCompetition: null,
      perClub: 2,
    });
    return extra.sort(compareScored);
  }
  return picked.sort(compareScored);
}

/**
 * Match page: 3 related matches. First each team's next fixture (up to 2, never this match), then
 * the best-ranked upcoming match of the same competition, then the best anywhere.
 */
export function composeMatchRelated(
  teamNext: readonly Scored[],
  sameCompetition: readonly Scored[],
  anywhere: readonly Scored[],
  thisId: number,
): Scored[] {
  const out: Scored[] = [];
  const add = (list: readonly Scored[]) => {
    for (const s of list) {
      if (out.length >= 3) return;
      if (s.id === thisId || out.some((o) => o.id === s.id)) continue;
      out.push(s);
    }
  };
  add(teamNext.slice(0, 2));
  add(onePerPairing(sameCompetition).filter((s) => isStrong(s) || out.length < 2));
  add(anywhere.filter(isStrong));
  return out.sort(compareScored);
}
