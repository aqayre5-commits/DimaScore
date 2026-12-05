import { db } from '@/lib/db/client';
import { getDataProvider } from '@/lib/data';
import { syncMissingCompetitionRatings } from '@/lib/ingestion/premier-league-ratings';
import { observeCron } from '@/lib/ops/observe-cron';

export const GET = observeCron('fixture-ratings', async () => {
  try {
    const ratings = await syncMissingCompetitionRatings(getDataProvider(), db);
    console.info(JSON.stringify({ event: 'fixture_ratings_sync', ...ratings }));
    return Response.json({ ok: true, ...ratings });
  } catch (error) {
    console.error(
      'Cron fixture-ratings failed:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return Response.json({ ok: false, error: 'Internal server error' }, { status: 500 });
  }
});
