import { NextResponse } from 'next/server';
import { db } from '@/lib/db/client';
import { getMatchEvents } from '@/lib/db/queries/match-detail';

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

  const revision = new URL(request.url).searchParams.get('scoreRevision');
  const expected = revision != null && /^\d{1,9}$/.test(revision) ? Number(revision) : undefined;
  const events = await getMatchEvents(db, fixtureId, expected);

  return NextResponse.json(events, {
    headers: {
      'Cache-Control': 'public, max-age=0, must-revalidate, s-maxage=2',
    },
  });
}
