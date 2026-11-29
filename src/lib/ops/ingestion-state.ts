import { and, count, inArray, lt, sql } from 'drizzle-orm';
import { fixtures, ingestionHeartbeats } from '@/lib/db/schema';
import {
  assessIngestion,
  LIVE_FIXTURE_STALE_MINUTES,
  minute,
  type IngestionOutcome,
} from './ingestion-policy';

async function withDeadline<T>(request: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Ingestion state database timeout')), 3000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function recordIngestionRun(
  job: string,
  source: string,
  startedAt: Date,
  outcome: IngestionOutcome,
) {
  const completedAt = new Date();
  try {
    const { db } = await import('@/lib/db/client');
    await withDeadline(
      db
        .insert(ingestionHeartbeats)
        .values({
          job,
          source,
          startedAt,
          completedAt,
          outcome,
          lastSuccessAt: outcome === 'ok' ? completedAt : null,
        })
        .onConflictDoUpdate({
          target: [ingestionHeartbeats.job, ingestionHeartbeats.source],
          set: {
            startedAt,
            completedAt,
            outcome,
            lastSuccessAt:
              outcome === 'ok' ? completedAt : sql`${ingestionHeartbeats.lastSuccessAt}`,
          },
          // A slow older run must not overwrite a more recent attempt.
          setWhere: sql`${ingestionHeartbeats.startedAt} <= excluded.started_at`,
        }),
    );
  } catch {
    // A missing migration or telemetry outage must not interrupt the fixture write path.
    console.error(JSON.stringify({ event: 'ingestion_heartbeat_write_failed', job, source }));
  }
}

export async function readIngestionReadiness() {
  const { db } = await import('@/lib/db/client');
  const now = Date.now();
  const [heartbeats, stale] = await withDeadline(
    Promise.all([
      db.select().from(ingestionHeartbeats),
      db
        .select({ count: count() })
        .from(fixtures)
        .where(
          and(
            inArray(fixtures.statusCode, ['1H', '2H', 'ET', 'LIVE']),
            lt(fixtures.updatedAt, new Date(now - LIVE_FIXTURE_STALE_MINUTES * minute)),
          ),
        ),
    ]),
  );
  return assessIngestion(heartbeats, stale[0]?.count ?? 0, now);
}
