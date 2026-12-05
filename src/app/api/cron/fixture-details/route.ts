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
    const results = await syncPendingFixtureDetails(provider);

    return NextResponse.json({
      ok: true,
      processed: results.length,
      ...(results.length > 0 ? { results } : { message: 'No fixtures missing details' }),
    });
  } catch (error) {
    console.error('Cron fixture-details failed:', error);
    return NextResponse.json({ ok: false, error: 'Internal server error' }, { status: 500 });
  }
});
