import { NextResponse } from 'next/server';
import { db } from '@/lib/db/client';
import { getMatchStatistics, getMatchPlayerStats } from '@/lib/db/queries/match-detail';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams) {
  const { id } = await params;
  const fixtureId = Number(id);
  if (
    !Number.isFinite(fixtureId) ||
    !Number.isInteger(fixtureId) ||
    fixtureId <= 0 ||
    fixtureId >= 2_000_000_000
  ) {
    return NextResponse.json({ error: 'Invalid fixture ID' }, { status: 400 });
  }

  const teamOnly = new URL(request.url).searchParams.get('scope') === 'team';
  const [teamStats, playerStats] = await Promise.all([
    getMatchStatistics(db, fixtureId),
    teamOnly ? null : getMatchPlayerStats(db, fixtureId),
  ]);

  return NextResponse.json(teamOnly ? { teamStats } : { teamStats, playerStats }, {
    headers: {
      'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=15',
    },
  });
}
