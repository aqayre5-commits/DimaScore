import { selectHomeFeatured, type HomeRankingFixture } from '@/lib/home/ranking';
import type { FixtureWithTeams } from '@/lib/db/queries';
import { asDate, pickFeaturedMatch } from './template-model';

export const PREMIER_LEAGUE_ID = 39;

type LeagueFixture = Omit<HomeRankingFixture, 'competitionId'> & { competitionId?: number };

/** League route fixtures are already scoped to the competition and edition by the query. */
export function selectPremierLeagueFeatured<T extends LeagueFixture>(
  fixtures: readonly T[],
  seasonYear: number,
  now: number,
): { hero: T | null; upcoming: T[] } {
  return selectCompetitionFeatured(fixtures, PREMIER_LEAGUE_ID, seasonYear, now);
}

export function selectCompetitionFeatured<T extends LeagueFixture>(
  fixtures: readonly T[],
  competitionId: number,
  seasonYear: number,
  now: number,
): { hero: T | null; upcoming: T[] } {
  const candidates = fixtures
    .filter(
      (fixture) =>
        (fixture.competitionId == null || fixture.competitionId === competitionId) &&
        (fixture.seasonYear == null || fixture.seasonYear === seasonYear),
    )
    .map((fixture) => ({
      ...fixture,
      competitionId,
      seasonYear,
      source: fixture,
    }));

  const { hero, upcoming } = selectHomeFeatured(candidates, {
    now,
    // Every eligible league match can be shown on its own competition page.
    minimumScores: { hero: 0, upcoming: 0 },
    allowSeasonFallback: true,
  });

  return {
    hero: hero?.fixture.source ?? null,
    upcoming: upcoming.map(({ fixture }) => fixture.source),
  };
}

export function pickCompetitionOverview(
  fixtures: FixtureWithTeams[],
  competitionId: number,
  seasonYear: number,
  isCurrent: boolean,
  now: number,
) {
  const selection = isCurrent
    ? selectCompetitionFeatured(fixtures, competitionId, seasonYear, now)
    : null;
  const hero = selection?.hero ?? pickFeaturedMatch(fixtures, new Date(now));
  const ranked = selection?.upcoming ?? [];
  if (ranked.length >= 3) return { hero, rail: ranked, railKind: 'upcoming' as const };

  const omitted = new Set([hero?.id, ...ranked.map(({ id }) => id)]);
  const alternatives = fixtures.filter(
    (fixture) => !omitted.has(fixture.id) && fixture.homeTeam && fixture.awayTeam,
  );
  const later = alternatives
    .filter(
      (fixture) =>
        isCurrent && fixture.statusCode === 'NS' && asDate(fixture.kickoffAt).getTime() > now,
    )
    .sort((a, b) => asDate(a.kickoffAt).getTime() - asDate(b.kickoffAt).getTime() || a.id - b.id);
  const upcoming = [...ranked, ...later.slice(0, 3 - ranked.length)];
  if (upcoming.length) return { hero, rail: upcoming, railKind: 'upcoming' as const };

  const results = alternatives
    .filter(
      (fixture) =>
        ['FT', 'AET', 'PEN'].includes(fixture.statusCode) &&
        fixture.homeScore != null &&
        fixture.awayScore != null &&
        asDate(fixture.kickoffAt).getTime() <= now,
    )
    .sort((a, b) => asDate(b.kickoffAt).getTime() - asDate(a.kickoffAt).getTime() || a.id - b.id)
    .slice(0, 3);
  return { hero, rail: results, railKind: 'results' as const };
}
