import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { sql } from 'drizzle-orm';
import type { DataProvider } from '@/lib/data/provider';
import * as schema from '@/lib/db/schema';
import { liveStateColumns, publishLiveObservation } from './live-state';
import { FINISHED_CODES_ARRAY, LIVE_CODES_ARRAY } from '@/lib/match-status';

// Statuses a stuck-but-unresolved match can sit in after dropping off the live
// feed: every in-progress code the poller refreshes (canonical LIVE set, incl.
// INT) plus SUSP (suspended). A fixture in one of these with a stale `updated_at`
// has been abandoned by the poller and needs re-fetching. PST/CANC are
// schedule-managed (not in-play), so they're left to the schedule sync.
const STALE_LIVE_CODES = [...LIVE_CODES_ARRAY, 'SUSP'];

export interface FinalizeStaleResult {
  stale: number;
  updated: number;
  skipped: number;
  notFound: number;
  apiCalls: number;
  /** Fixture ids finalized this run — used to ping IndexNow with the freshly-completed matches. */
  finalizedIds: number[];
}

// Scheduler backstop for stalled and missed fixtures. The fast poller also rechecks
// missing fixtures by ID. Both use the same revision guard before accepting a result.
export async function finalizeStaleFixtures(
  provider: DataProvider,
  db: NeonHttpDatabase<typeof schema>,
  opts: { staleAfterHours?: number; staleAfterMinutes?: number; max?: number } = {},
): Promise<FinalizeStaleResult> {
  const staleAfterHours = opts.staleAfterHours ?? 3;
  const staleAfterMinutes = opts.staleAfterMinutes ?? 5;
  const max = opts.max ?? 100;

  const staleRows = await db
    .select(liveStateColumns)
    .from(schema.fixtures)
    .where(
      sql`(
            ${schema.fixtures.statusCode} IN (${sql.join(
              STALE_LIVE_CODES.map((c) => sql`${c}`),
              sql`, `,
            )})
            AND ${schema.fixtures.updatedAt} < NOW() - make_interval(mins => ${staleAfterMinutes})
          )
          OR (
            ${schema.fixtures.statusCode} = 'NS'
            AND ${schema.fixtures.kickoffAt} < NOW() - make_interval(hours => ${staleAfterHours})
          )`,
    )
    .limit(max);

  if (staleRows.length === 0) {
    return { stale: 0, updated: 0, skipped: 0, notFound: 0, apiCalls: 0, finalizedIds: [] };
  }

  const staleMap = new Map(staleRows.map((r) => [r.id, r]));
  const ids = staleRows.map((r) => r.id);
  const BATCH = 20; // API supports ?ids=id1-id2-... up to 20
  let updated = 0;
  let skipped = 0;
  let apiCalls = 0;
  const finalizedIds: number[] = [];

  for (let i = 0; i < ids.length; i += BATCH) {
    const batch = ids.slice(i, i + BATCH);
    const fixtures = await provider.getFixtures({ ids: batch });
    apiCalls++;

    for (const f of fixtures) {
      const stale = staleMap.get(f.id);
      if (!stale) continue;

      const published = await publishLiveObservation(db, stale, f);
      if (published?.changed) {
        updated++;
        if ((FINISHED_CODES_ARRAY as readonly string[]).includes(f.status.short))
          finalizedIds.push(f.id);
      } else {
        skipped++;
      }
      staleMap.delete(f.id);
    }
  }

  return {
    stale: staleRows.length,
    updated,
    skipped,
    notFound: staleMap.size,
    apiCalls,
    finalizedIds,
  };
}
