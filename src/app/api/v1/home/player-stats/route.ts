import { cacheLife } from 'next/cache';
import { directoryEntries } from '@/lib/constants/competition-directory';
import { db } from '@/lib/db/client';
import {
  getAvailableSeasons,
  getResolvedTopAssists,
  getResolvedTopScorers,
  getTopCardsForLeague,
  type TopPlayerRow,
} from '@/lib/db/queries/league';
import {
  HOME_PLAYER_METRICS,
  type HomePlayerMetric,
  type HomePlayerStat,
} from '@/lib/home/player-stats';
import { locales, type Locale } from '@/lib/i18n/config';

const competitions = new Set(directoryEntries('en').map((entry) => entry.competitionId));
const LIMIT = 10;

async function competitionSeasons(competitionId: number) {
  'use cache';
  cacheLife('minutes');
  return (await getAvailableSeasons(db, competitionId, false)).map(({ year }) => year);
}

function toStat(
  player: Pick<TopPlayerRow, 'playerId' | 'playerSlug' | 'playerName' | 'teamName' | 'teamLogo'>,
  value: number,
): HomePlayerStat {
  return {
    id: player.playerId,
    slug: player.playerSlug,
    name: player.playerName,
    team: player.teamName,
    teamLogo: player.teamLogo,
    value,
  };
}

async function getPlayerStats(
  competitionId: number,
  season: number,
  locale: Locale,
  metric: HomePlayerMetric,
): Promise<HomePlayerStat[]> {
  'use cache';
  cacheLife('minutes');
  if (metric === 'yellow' || metric === 'red') {
    const key = metric === 'yellow' ? 'yellowCards' : 'redCards';
    const rows = await getTopCardsForLeague(db, competitionId, season, LIMIT, locale, key);
    return rows.filter((p) => p[key] > 0).map((p) => toStat(p, p[key]));
  }
  const getLeaders = metric === 'goals' ? getResolvedTopScorers : getResolvedTopAssists;
  const rows = await getLeaders(db, competitionId, season, locale, LIMIT);
  return rows.map((p) => toStat(p, p[metric]));
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get('competition') ?? '';
  const year = params.get('season') ?? '';
  const competitionId = Number(id);
  const season = Number(year);
  const locale = locales.find((value) => value === params.get('locale'));
  const metric = HOME_PLAYER_METRICS.find((value) => value === params.get('metric'));
  if (
    !/^\d{1,9}$/.test(id) ||
    !competitions.has(competitionId) ||
    !/^\d{4}$/.test(year) ||
    !locale ||
    !metric
  ) {
    return Response.json(
      { error: 'Invalid competition, season, locale or metric' },
      { status: 400 },
    );
  }

  if (!(await competitionSeasons(competitionId)).includes(season)) {
    return Response.json({ error: 'Competition season not found' }, { status: 404 });
  }

  const rows = await getPlayerStats(competitionId, season, locale, metric);
  return Response.json(rows, {
    headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300' },
  });
}
