import { selectHomeFeatured, type HomeRankingFixture } from '@/lib/home/ranking';

export const PREMIER_LEAGUE_ID = 39;

type LeagueFixture = Omit<HomeRankingFixture, 'competitionId'> & { competitionId?: number };

/** League route fixtures are already scoped to the competition and edition by the query. */
export function selectPremierLeagueFeatured<T extends LeagueFixture>(
  fixtures: readonly T[],
  seasonYear: number,
  now: number,
): { hero: T | null; upcoming: T[] } {
  const candidates = fixtures
    .filter(
      (fixture) =>
        (fixture.competitionId == null || fixture.competitionId === PREMIER_LEAGUE_ID) &&
        (fixture.seasonYear == null || fixture.seasonYear === seasonYear),
    )
    .map((fixture) => ({
      ...fixture,
      competitionId: PREMIER_LEAGUE_ID,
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
