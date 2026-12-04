import { NextResponse } from 'next/server';
import { db } from '@/lib/db/client';
import { getDataProvider } from '@/lib/data';
import type { DataProvider } from '@/lib/data/provider';
import { observeCron } from '@/lib/ops/observe-cron';
import {
  syncFixtureDetailsBatch,
  getFixturesMissingDetails,
  getPenFixturesMissingShootout,
  getScoredFixturesMissingEvents,
} from '@/lib/ingestion/fixture-details';
import { syncMissingPremierLeagueRatings } from '@/lib/ingestion/premier-league-ratings';

async function syncPendingFixtureDetails(provider: DataProvider) {
  const missingDetails = await getFixturesMissingDetails(db, 50);
  // Shootout fixtures synced before the kicks were published upstream get one more pass.
  const missingShootout = await getPenFixturesMissingShootout(db, 10);
  const missingEvents = await getScoredFixturesMissingEvents(db, 20);
  const fixtureIds = [...new Set([...missingDetails, ...missingShootout, ...missingEvents])];

  return fixtureIds.length > 0 ? syncFixtureDetailsBatch(provider, db, fixtureIds) : [];
}

export const GET = observeCron('fixture-details', async () => {
  try {
    const provider = getDataProvider();
    const results = await syncPendingFixtureDetails(provider).catch((error) => {
      console.error('Cron fixture-details failed:', error);
      return null;
    });

    // The regular pass may have just written ratings. Check coverage after that pass finishes,
    // including when it has written only part of its batch and thrown.
    const ratings = await syncMissingPremierLeagueRatings(provider, db).catch((error) => {
      console.error('Cron fixture-details ratings sweep failed:', error);
      return null;
    });

    if (results === null) {
      return NextResponse.json({ ok: false, error: 'Internal server error' }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      processed: results.length,
      ...(results.length > 0 ? { results } : { message: 'No fixtures missing details' }),
      ratings,
      failed: ratings?.failed ?? 1,
    });
  } catch (error) {
    console.error('Cron fixture-details failed:', error);
    return NextResponse.json({ ok: false, error: 'Internal server error' }, { status: 500 });
  }
});
