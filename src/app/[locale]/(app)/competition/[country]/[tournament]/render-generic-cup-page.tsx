import { cacheLife } from 'next/cache';
import type { Locale } from '@/lib/i18n/config';
import {
  getRelatedCompetitionIds,
  type MegaMenuEntry,
} from '@/lib/constants/competitions-mega-menu';
import { db } from '@/lib/db/client';
import { getLeagueCoverage, type getCompetitionById } from '@/lib/db/queries/league';
import { getInjuriesForCompetition } from '@/lib/db/queries/injuries';
import { InjuriesTab } from '@/components/league/InjuriesTab';
import { LeagueAboutCard } from '@/components/league/LeagueAboutCard';
import { RelatedCompetitions } from '@/components/tournament/RelatedCompetitions';
import { CompetitionMediaSection } from '@/components/tournament/CompetitionMediaSection';
import { renderDomesticCupPage } from './render-domestic-cup-page';

async function getCoveredInjuries(competitionId: number, seasonYear: number, locale: Locale) {
  'use cache';
  cacheLife('minutes');
  const coverage = await getLeagueCoverage(db, competitionId, seasonYear);
  return coverage?.injuries
    ? getInjuriesForCompetition(db, competitionId, seasonYear, 30, locale)
    : null;
}

/** Render remaining finals and qualifiers with the shared fixtures, standings and draw. */
export function renderGenericCupPage(
  competition: NonNullable<Awaited<ReturnType<typeof getCompetitionById>>>,
  entry: MegaMenuEntry,
  locale: Locale,
  rawLocale: string,
  rawCountry: string,
  rawTournament: string,
  seasonParam?: string,
  roundSlug?: string,
  bracket = false,
) {
  return renderDomesticCupPage(
    competition,
    entry,
    locale,
    rawLocale,
    rawCountry,
    rawTournament,
    seasonParam,
    roundSlug,
    bracket,
    {
      legacyGroupStage: true,
      belowContent: async (seasonYear) => {
        const injuries = await getCoveredInjuries(competition.id, seasonYear, locale);
        return (
          <>
            <LeagueAboutCard competition={competition} seasonYear={seasonYear} locale={locale} />
            {injuries != null && <InjuriesTab injuries={injuries} />}
            <RelatedCompetitions
              competitionIds={getRelatedCompetitionIds(competition.id)}
              locale={locale}
            />
            <CompetitionMediaSection competitionId={competition.id} locale={locale} />
          </>
        );
      },
    },
  );
}
