import { notFound } from 'next/navigation';
import { resolveCompetitionSeason } from '@/lib/competitions/league-season-query';

/** Defense for direct renders that do not pass through the middleware archive check. */
export async function requirePublicEdition(competitionId: number, seasonYear: number) {
  const resolved = await resolveCompetitionSeason(competitionId, seasonYear);
  if (resolved.requestedOutOfWindow) notFound();
  return resolved;
}
