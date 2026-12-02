/** A card needs a score of at least this to count as "strong". */
export const STRONG_MIN = 16;

/**
 * Walk `items` in rank order and keep those within the caps. A skipped match is replaced by the
 * next ranked one.
 */
export function pickWithinCaps<T extends { competitionId: number; homeId: number; awayId: number }>(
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
