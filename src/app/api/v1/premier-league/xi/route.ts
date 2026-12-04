import { cacheCompetitionData } from '@/lib/competitions/cache-life';
import { resolveCompetitionSeason } from '@/lib/competitions/league-season-query';
import { PREMIER_LEAGUE_ID } from '@/lib/competitions/premier-league-featured';
import { db } from '@/lib/db/client';
import { getLeagueFixtures } from '@/lib/db/queries/league';
import { getPremierLeagueXI } from '@/lib/db/queries/premier-league-matchweek';
import { locales, type Locale } from '@/lib/i18n/config';

async function getCachedXI(
  season: number,
  period: number | 'season',
  locale: Locale,
  archived: boolean,
) {
  'use cache';
  cacheCompetitionData(archived);
  const fixtures = await getLeagueFixtures(db, PREMIER_LEAGUE_ID, season);
  return getPremierLeagueXI(db, season, fixtures, period, locale);
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const year = params.get('season') ?? '';
  const selection = params.get('period') ?? '';
  const locale = locales.find((value) => value === params.get('locale'));
  const period = selection === 'season' ? selection : Number(selection);
  if (
    !/^\d{4}$/.test(year) ||
    !locale ||
    (period !== 'season' && (!/^[1-9]\d?$/.test(selection) || period > 38))
  ) {
    return Response.json({ error: 'Invalid season, period or locale' }, { status: 400 });
  }

  const season = Number(year);
  const { seasonYear, currentSeasonYear, requestedOutOfWindow } = await resolveCompetitionSeason(
    PREMIER_LEAGUE_ID,
    season,
  );
  if (requestedOutOfWindow || seasonYear !== season) {
    return Response.json({ error: 'Premier League season not found' }, { status: 404 });
  }

  const archived = currentSeasonYear != null && season < currentSeasonYear;
  const xi = await getCachedXI(season, period, locale, archived);
  if (!xi) {
    return Response.json({ error: 'Premier League period not available' }, { status: 404 });
  }

  return Response.json(xi, {
    headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' },
  });
}
