import { cacheCompetitionData } from '@/lib/competitions/cache-life';
import { getCachedCompetition } from '@/lib/competitions/cached-competition';
import { resolveCompetitionSeason } from '@/lib/competitions/league-season-query';
import { findEntryByCompetitionId } from '@/lib/constants/competitions-mega-menu';
import { db } from '@/lib/db/client';
import { getLeagueFixtures } from '@/lib/db/queries/league';
import { getLeagueXI } from '@/lib/db/queries/premier-league-matchweek';
import { locales, type Locale } from '@/lib/i18n/config';

async function getCachedXI(
  competitionId: number,
  season: number,
  period: number | 'season',
  locale: Locale,
  archived: boolean,
) {
  'use cache';
  cacheCompetitionData(archived);
  const fixtures = await getLeagueFixtures(db, competitionId, season);
  return getLeagueXI(db, competitionId, season, fixtures, period, locale);
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const competition = params.get('competition') ?? '';
  const year = params.get('season') ?? '';
  const selection = params.get('period') ?? '';
  const locale = locales.find((value) => value === params.get('locale'));
  if (
    !/^[1-9]\d{0,8}$/.test(competition) ||
    !/^\d{4}$/.test(year) ||
    !locale ||
    (selection !== 'season' && !/^[1-9]\d?$/.test(selection))
  ) {
    return Response.json(
      { error: 'Invalid competition, season, period or locale' },
      { status: 400 },
    );
  }

  const competitionId = Number(competition);
  const entry = findEntryByCompetitionId(competitionId);
  const league = entry && (await getCachedCompetition(competitionId));
  if (!league || league.type !== 'League') {
    return Response.json({ error: 'League not found' }, { status: 404 });
  }

  const season = Number(year);
  const { seasonYear, currentSeasonYear, requestedOutOfWindow } = await resolveCompetitionSeason(
    competitionId,
    season,
  );
  if (requestedOutOfWindow || seasonYear !== season) {
    return Response.json({ error: 'League season not found' }, { status: 404 });
  }

  const archived = currentSeasonYear != null && season < currentSeasonYear;
  const period = selection === 'season' ? selection : Number(selection);
  const xi = await getCachedXI(competitionId, season, period, locale, archived);
  if (!xi) {
    return Response.json({ error: 'League period not available' }, { status: 404 });
  }

  return Response.json(xi, {
    headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' },
  });
}
