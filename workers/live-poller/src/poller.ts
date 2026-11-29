import { and, gte, inArray } from 'drizzle-orm';
import { getDataProvider } from '@/lib/data';
import { db } from '@/lib/db/client';
import * as schema from '@/lib/db/schema';
import {
  liveStateColumns,
  publishLiveObservation,
  type LivePublication,
} from '@/lib/ingestion/live-state';
import { FINISHED_CODES_ARRAY, LIVE_CODES_ARRAY, isAtEndOfPlay, isLive } from '@/lib/match-status';
import { syncCompetitionsWithSeasons } from '@/lib/ingestion/reference-data';
import { syncLiveFixtureDetails, syncFixtureDetails } from '@/lib/ingestion/fixture-details';
import { getPusherServer } from '@/lib/realtime/pusher-server';
import { CHANNELS, EVENTS } from '@/lib/realtime/channels';
import type { ScoreUpdatePayload } from '@/lib/realtime/channels';
import { VERIFIED_COMPETITIONS } from '@/lib/constants/competitions';
import { areDetailsDue } from './diff';
import type { DataProvider } from '@/lib/data/provider';
import type { NormalizedFixture } from '@/lib/data/types';
import {
  createCompetitionAutoLoader,
  createCompetitionIdCache,
  describePgError,
  filterKnownCompetitions,
  missingCompetitionIds,
} from './guards';
import { trackCall, resetTick, isQuotaExhausted } from './quota';
import { fixturesWithCompleteKits } from '@/lib/match/kit-colours';

const TRACKED_COMPETITION_IDS = new Set(VERIFIED_COMPETITIONS.map((c) => c.id));

// Re-fetch a live fixture's events at most this often (or immediately on a score delta).
const EVENT_THROTTLE_MS = 120_000;
// Per-fixture last events-sync time; persists across ticks in the long-running worker.
const lastEventSync = new Map<number, number>();

// Competition ids present in `competitions`. A fixture whose competition is missing would fail the
// fixtures -> competitions foreign key on every tick, so it is skipped instead. Cached for 5 min.
const COMPETITION_CACHE_TTL_MS = 5 * 60_000;
const getKnownCompetitionIds = createCompetitionIdCache(async () => {
  const rows = await db.select({ id: schema.competitions.id }).from(schema.competitions);
  return rows.map((r) => r.id);
}, COMPETITION_CACHE_TTL_MS);
// Fixture ids already reported as skipped, so each is logged once, not every tick.
const loggedSkips = new Set<number>();

// An allow-listed competition missing from `competitions` (the 26 Nov U17 World Cup incident) is
// loaded automatically: one league id, ~1 API-Football call (/leagues?id=). Each id is tried at most
// once per cooldown, success or failure, and never blocks or aborts a tick.
const AUTOLOAD_COOLDOWN_MS = 45 * 60_000;
const autoLoadCompetitions = createCompetitionAutoLoader({
  allowList: TRACKED_COMPETITION_IDS,
  cooldownMs: AUTOLOAD_COOLDOWN_MS,
  log: (message) => console.log(message),
  onLoaded: () => getKnownCompetitionIds.invalidate(),
  load: async (competitionId) => {
    const meta = VERIFIED_COMPETITIONS.find((c) => c.id === competitionId);
    if (!meta) throw new Error(`competition ${competitionId} is not on the allow-list`);
    trackCall();
    const res = await syncCompetitionsWithSeasons(getDataProvider(), db, [meta]);
    if (res.competitions.updated === 0)
      throw new Error('API-Football returned no league for this id');
  },
});

export interface PollResult {
  liveCount: number;
  trackedCount: number;
  updatedCount: number;
  apiCalls: number;
  degraded: boolean;
}

export async function pollLiveFixtures(): Promise<PollResult> {
  if (isQuotaExhausted()) {
    console.warn('[poller] Quota nearly exhausted, skipping poll');
    return { liveCount: 0, trackedCount: 0, updatedCount: 0, apiCalls: 0, degraded: true };
  }

  const provider = getDataProvider();

  const allLive = await provider.getLiveFixtures();
  trackCall();

  const trackedLive = allLive.filter((f) => TRACKED_COMPETITION_IDS.has(f.league.id));
  const knownCompetitionIds =
    trackedLive.length > 0 ? await getKnownCompetitionIds() : new Set<number>();
  const { kept: liveFixtures, newlySkipped } = filterKnownCompetitions(
    trackedLive,
    knownCompetitionIds,
    loggedSkips,
  );
  // Fire and forget: the loader never rejects and has its own cooldown, so it cannot block the tick.
  const missingIds = missingCompetitionIds(trackedLive, knownCompetitionIds);
  if (missingIds.length > 0) void autoLoadCompetitions(missingIds);
  let degraded = newlySkipped.length > 0 || missingIds.length > 0;
  for (const f of newlySkipped) {
    console.warn(
      `  [skip] fixture=${f.id} competition=${f.league.id} is not in competitions; skipping (logged once)`,
    );
  }

  const now = Date.now();
  const liveById = new Map(liveFixtures.map((fixture) => [fixture.id, fixture]));
  const candidates = await db
    .select(liveStateColumns)
    .from(schema.fixtures)
    .where(
      and(
        inArray(schema.fixtures.statusCode, [...LIVE_CODES_ARRAY, 'SUSP']),
        gte(schema.fixtures.kickoffAt, new Date(now - 8 * 60 * 60_000)),
      ),
    );
  const checks = candidates
    .filter(
      (row) =>
        TRACKED_COMPETITION_IDS.has(row.competitionId ?? 0) &&
        (!liveById.has(row.id) ||
          (isAtEndOfPlay(row.statusCode, row.minute) &&
            now - (row.updatedAt?.getTime() ?? 0) >= 90_000)) &&
        (lastLookup.get(row.id)?.kind !== (liveById.has(row.id) ? 'stalled' : 'missing') ||
          now - (lastLookup.get(row.id)?.at ?? 0) >= 60_000),
    )
    .slice(0, 20);
  for (const [id, { at }] of lastLookup) if (now - at > 120_000) lastLookup.delete(id);
  const published = new Map<number, LivePublication>();
  const publish = async (observed: NormalizedFixture[]) => {
    const dbRows = observed.length
      ? await db
          .select(liveStateColumns)
          .from(schema.fixtures)
          .where(
            inArray(
              schema.fixtures.id,
              observed.map((f) => f.id),
            ),
          )
      : [];
    const dbMap = new Map(dbRows.map((row) => [row.id, row]));
    for (const f of observed) {
      try {
        const result = await publishLiveObservation(db, dbMap.get(f.id), f);
        if (!result) continue;
        const earlier = published.get(f.id);
        published.set(f.id, {
          ...result,
          changed: result.changed || (earlier?.changed ?? false),
          scoreChanged: result.scoreChanged || (earlier?.scoreChanged ?? false),
        });
        if (result.changed) {
          console.log(
            `  [delta] fixture=${f.id} revision=${result.scoreRevision} score=${f.goals.home}-${f.goals.away} status=${f.status.short} min=${f.status.elapsed}`,
          );
          if (result.scoreChanged && process.env.PUSHER_APP_ID) void pushScore(f);
        }
      } catch (error) {
        degraded = true;
        console.error(`  [upsert] fixture=${f.id} failed: ${describePgError(error)}`);
      }
    }
  };
  await publish([...liveById.values()]);
  if (checks.length && !isQuotaExhausted()) {
    for (const row of checks)
      lastLookup.set(row.id, { at: now, kind: liveById.has(row.id) ? 'stalled' : 'missing' });
    trackCall();
    try {
      const confirmed = await provider.getFixtures({ ids: checks.map((row) => row.id) });
      for (const fixture of confirmed) liveById.set(fixture.id, fixture);
      await publish(confirmed);
    } catch {
      degraded = true;
      console.error('[poller] Missing or stalled fixture lookup failed');
    }
  }
  const observed = [...liveById.values()];
  const details = observed.filter(
    (f) => published.has(f.id) && (isLive(f.status.short) || published.get(f.id)?.scoreChanged),
  );
  const previousDetailsFailed = detailFailed;
  if (details.length && !detailsRunning) {
    detailsRunning = true;
    detailFailed = false;
    void syncDetails(provider, details, published)
      .catch(() => {
        detailFailed = true;
        console.error('[poller] Detail batch failed');
      })
      .finally(() => {
        detailsRunning = false;
      });
  }
  const { tickCalls } = resetTick();
  return {
    liveCount: allLive.length,
    trackedCount: liveFixtures.length + checks.length,
    updatedCount: [...published.values()].filter((item) => item.changed).length,
    apiCalls: tickCalls,
    degraded: degraded || previousDetailsFailed,
  };
}

const lastLookup = new Map<number, { at: number; kind: 'stalled' | 'missing' }>();
let detailsRunning = false;
let detailFailed = false;

async function pushScore(fixture: NormalizedFixture) {
  const payload: ScoreUpdatePayload = {
    fixtureId: fixture.id,
    homeName: fixture.homeTeam.name,
    awayName: fixture.awayTeam.name,
    homeScore: fixture.goals.home,
    awayScore: fixture.goals.away,
    statusCode: fixture.status.short,
    minute: fixture.status.elapsed,
    extraMinute: fixture.status.extra ?? null,
  };
  try {
    await getPusherServer().trigger(
      [CHANNELS.LIVE_SCORES, CHANNELS.fixture(fixture.id)],
      EVENTS.SCORE_UPDATE,
      payload,
    );
  } catch {
    console.error(`  [pusher] Failed to trigger for fixture=${fixture.id}`);
  }
}

async function syncDetails(
  provider: DataProvider,
  liveFixtures: NormalizedFixture[],
  published: Map<number, LivePublication>,
) {
  const fixtureIds = liveFixtures.map((f) => f.id);
  const leagueIds = [...new Set(liveFixtures.map((f) => f.league.id))];
  const coverageRows = await db
    .select({
      leagueId: schema.leagueCoverage.leagueId,
      season: schema.leagueCoverage.season,
      events: schema.leagueCoverage.events,
      lineups: schema.leagueCoverage.lineups,
      statisticsFixtures: schema.leagueCoverage.statisticsFixtures,
    })
    .from(schema.leagueCoverage)
    .where(inArray(schema.leagueCoverage.leagueId, leagueIds));
  const coverage = new Map<string, { events: boolean; lineups: boolean; statistics: boolean }>();
  for (const r of coverageRows) {
    coverage.set(`${r.leagueId}-${r.season}`, {
      events: !!r.events,
      lineups: !!r.lineups,
      statistics: !!r.statisticsFixtures,
    });
  }

  const resolveCov = (leagueId: number, season: number) => {
    const current = coverage.get(`${leagueId}-${season}`);
    if (current && (current.events || current.lineups || current.statistics)) return current;
    const previous = coverage.get(`${leagueId}-${season - 1}`);
    if (previous && (previous.events || previous.lineups || previous.statistics)) return previous;
    return current ?? previous ?? null;
  };

  const existingLineups = await db
    .select({ fixtureId: schema.fixtureLineups.fixtureId, colors: schema.fixtureLineups.colors })
    .from(schema.fixtureLineups)
    .where(inArray(schema.fixtureLineups.fixtureId, fixtureIds));
  const hasCompleteKits = fixturesWithCompleteKits(existingLineups);

  const now = Date.now();
  for (const f of liveFixtures) {
    if (isQuotaExhausted()) {
      detailFailed = true;
      break;
    }
    if ((FINISHED_CODES_ARRAY as readonly string[]).includes(f.status.short)) {
      if (['FT', 'AET', 'PEN'].includes(f.status.short)) {
        for (let call = 0; call < 4; call++) trackCall();
        await syncFixtureDetails(provider, db, f.id);
      }
      continue;
    }
    const cov = resolveCov(f.league.id, f.league.season);
    if (!cov) continue;
    const wantLineups = cov.lineups && !hasCompleteKits.has(f.id);
    // A minute-only delta (every live fixture, about once a minute) must not bypass the throttle:
    // only real changes (new fixture, score, status) fetch events/statistics immediately.
    const due = areDetailsDue({
      changes:
        published.get(f.id)?.eventsPending || published.get(f.id)?.scoreChanged
          ? ['score']
          : undefined,
      lastSyncAt: lastEventSync.get(f.id),
      now,
      throttleMs: EVENT_THROTTLE_MS,
    });
    const wantEvents = cov.events && due;
    const wantStatistics = cov.statistics && due;
    if (!wantLineups && !wantEvents && !wantStatistics) continue;
    try {
      if (wantEvents) trackCall();
      if (wantLineups) trackCall();
      if (wantStatistics) trackCall();
      const counts = await syncLiveFixtureDetails(provider, db, f.id, {
        events: wantEvents,
        lineups: wantLineups,
        statistics: wantStatistics,
      });
      if (wantEvents && counts.eventsAccepted !== false) lastEventSync.set(f.id, now);
      console.log(
        `  [details] fixture=${f.id} events=${counts.events} lineups=${counts.lineups} stats=${counts.statistics}`,
      );
    } catch (err) {
      detailFailed = true;
      console.error(
        `  [details] fixture=${f.id} failed:`,
        err instanceof Error ? err.message : err,
      );
    }
  }
}
