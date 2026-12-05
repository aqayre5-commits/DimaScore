import { cacheCompetitionData } from '@/lib/competitions/cache-life';
import { getCachedCompetition } from '@/lib/competitions/cached-competition';
import {
  supportsCompetitionXI,
  type CupXIRoundKey,
} from '@/lib/competitions/competition-xi-rounds';
import { GROUP_STAGE_TEMPLATE_IDS } from '@/lib/competitions/group-stage';
import { resolveCompetitionSeason } from '@/lib/competitions/league-season-query';
import { findEntryByCompetitionId } from '@/lib/constants/competitions-mega-menu';
import { db } from '@/lib/db/client';
import { getLeagueFixtures } from '@/lib/db/queries/league';
import { getCupXI, getLeagueXI } from '@/lib/db/queries/premier-league-matchweek';
import { locales, type Locale } from '@/lib/i18n/config';

async function getCachedXI(
  competitionId: number,
  season: number,
  period: number | 'season' | CupXIRoundKey,
  locale: Locale,
  archived: boolean,
) {
  'use cache';
  cacheCompetitionData(archived);
  const fixtures = await getLeagueFixtures(db, competitionId, season);
  return typeof period === 'number' || period === 'season'
    ? getLeagueXI(db, competitionId, season, fixtures, period, locale)
    : getCupXI(db, competitionId, season, fixtures, period, locale);
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const competition = params.get('competition') ?? '';
  const year = params.get('season') ?? '';
  const selection = params.get('period') ?? '';
  const locale = locales.find((value) => value === params.get('locale'));
  const cupRound = selection.length <= 96 && /^round:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(selection);
  if (
    !/^[1-9]\d{0,8}$/.test(competition) ||
    !/^\d{4}$/.test(year) ||
    !locale ||
    (selection !== 'season' && !/^[1-9]\d?$/.test(selection) && !cupRound)
  ) {
    return Response.json(
      { error: 'Invalid competition, season, period or locale' },
      { status: 400 },
    );
  }

  const competitionId = Number(competition);
  const season = Number(year);
  const entry = findEntryByCompetitionId(competitionId);
  const competitionData = entry && (await getCachedCompetition(competitionId));
  if (
    !competitionData ||
    competitionData.type !== (cupRound ? 'Cup' : 'League') ||
    !supportsCompetitionXI(competitionId, season)
  ) {
    return Response.json({ error: 'Competition not found' }, { status: 404 });
  }

  const { seasonYear, currentSeasonYear, requestedOutOfWindow } = await resolveCompetitionSeason(
    competitionId,
    season,
    GROUP_STAGE_TEMPLATE_IDS.has(competitionId),
  );
  if (requestedOutOfWindow || seasonYear !== season) {
    return Response.json({ error: 'Competition season not found' }, { status: 404 });
  }

  const archived = currentSeasonYear != null && season < currentSeasonYear;
  const period = cupRound
    ? (selection as CupXIRoundKey)
    : selection === 'season'
      ? selection
      : Number(selection);
  const xi = await getCachedXI(competitionId, season, period, locale, archived);
  if (!xi) {
    return Response.json({ error: 'Competition period not available' }, { status: 404 });
  }

  return Response.json(xi, {
    headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' },
  });
}
