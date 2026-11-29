/**
 * Top matches: selection rules. Pure and weight-free (no club or competition tables), so the Home
 * client can run it over the ranked candidates the server sends. The ranking itself is in score.ts
 * and never leaves the server.
 */

/** A scored candidate, already in rank order (best first). */
export interface RankedItem {
  id: number;
  competitionId: number;
  homeId: number;
  awayId: number;
  /** Score of 16 or more (the existing "no signal" threshold). */
  strong: boolean;
  /** Kicks off later than the first 72 hours (only used when too few strong matches are near). */
  far: boolean;
}

/** A card needs a score of at least this to count as "strong". */
export const STRONG_MIN = 16;

/**
 * Walk `items` in rank order and keep those within the caps. A skipped match is replaced by the
 * next ranked one.
 */
export function pickWithinCaps<T extends Pick<RankedItem, 'competitionId' | 'homeId' | 'awayId'>>(
  items: readonly T[],
  opts: { limit: number; perCompetition: number | null; perClub: number },
): T[] {
  const out: T[] = [];
  const perComp = new Map<number, number>();
  const perClub = new Map<number, number>();
  for (const item of items) {
    if (out.length >= opts.limit) break;
    if (
      opts.perCompetition != null &&
      (perComp.get(item.competitionId) ?? 0) >= opts.perCompetition
    )
      continue;
    if ((perClub.get(item.homeId) ?? 0) >= opts.perClub) continue;
    if ((perClub.get(item.awayId) ?? 0) >= opts.perClub) continue;
    out.push(item);
    perComp.set(item.competitionId, (perComp.get(item.competitionId) ?? 0) + 1);
    perClub.set(item.homeId, (perClub.get(item.homeId) ?? 0) + 1);
    perClub.set(item.awayId, (perClub.get(item.awayId) ?? 0) + 1);
  }
  return out;
}

/**
 * Home: 3 cards when 3 strong matches survive "max 1 per competition", 2 when only 2 do, never
 * fewer than 2 strong ones if they exist anywhere: the cap relaxes to 2 per competition, then the
 * window widens from 72 hours to 7 days. Fewer than 2 even then: the caller tops up by time.
 * `items` are in rank order; `eligible` removes the hero and anything no longer upcoming.
 */
export function pickHomeTop<T extends RankedItem>(
  items: readonly T[],
  eligible: (item: T) => boolean,
): T[] {
  const strong = items.filter((i) => i.strong && eligible(i));
  for (const pool of [strong.filter((i) => !i.far), strong]) {
    for (const perCompetition of [1, 2]) {
      const picked = pickWithinCaps(pool, { limit: 3, perCompetition, perClub: 2 });
      if (picked.length >= 2) return picked;
    }
  }
  return pickWithinCaps(strong, { limit: 3, perCompetition: 2, perClub: 2 });
}
