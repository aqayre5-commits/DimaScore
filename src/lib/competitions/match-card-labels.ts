import { getTranslations } from 'next-intl/server';
import type { CompetitionHomeCards } from '@/components/league/template/CompetitionBits';
import type { FixtureWithTeams } from '@/lib/db/queries';
import { pickCompetitionOverview } from './premier-league-featured';

export async function getCompetitionMatchCardLabels(locale: string) {
  const [home, homepage, match] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'homepage' }),
    getTranslations({ locale, namespace: 'matchDetail' }),
  ]);

  return {
    comingUp: home('comingUp'),
    matchCentre: home('matchCentre'),
    today: homepage('today'),
    tomorrow: homepage('tomorrow'),
    liveTag: match('live'),
    halfTime: match('halfTime'),
    fullTime: match('fullTime'),
  };
}

export function competitionHomeCards(
  labels: Awaited<ReturnType<typeof getCompetitionMatchCardLabels>>,
  fixtures: FixtureWithTeams[],
  competitionId: number,
  seasonYear: number,
  isCurrent: boolean,
  snapshotTime: number,
): CompetitionHomeCards {
  const { hero, rail, railKind } = pickCompetitionOverview(
    fixtures,
    competitionId,
    seasonYear,
    isCurrent,
    snapshotTime,
  );
  return {
    ...labels,
    snapshotTime,
    featuredId: hero?.id ?? null,
    railIds: rail.map(({ id }) => id),
    railKind,
  };
}
