import { db } from '@/lib/db/client';
import { getHomeWindowFixtures } from '@/lib/db/queries/home-page';
import { isLive, isLiveObservationStale } from '@/lib/match-status';
import { toSiteDateKey } from '@/lib/utils/date';
import { homeEditorialStore } from './editorial-store';
import type { HomeFeaturedMatch, HomeFeaturedSnapshot } from './editorial-types';
import { shiftDayKey, type HomeCompetition, type HomeFixture } from './model';
import { selectHomeFeatured, type HomeRankingContext, type HomeRankingScore } from './ranking';
import { loadHomeRankingContexts } from './ranking-context';
import { MOROCCO_RANKING_VERSION } from './ranking-morocco';

const STATE_KEY = `home-editorial/${MOROCCO_RANKING_VERSION}/selection`;
const LEASE_KEY = `home-editorial/${MOROCCO_RANKING_VERSION}/lease`;
const LIVE_REFRESH_MS = 7_500;
const IDLE_REFRESH_MS = 60_000;
const KICKOFF_CONFIRMATION_MS = 5 * 60_000;
const MAX_PRE_KICKOFF_TABLE_AGE_MS = 90_000;
const LEASE_MS = 5_000;

interface BeforeKickoff {
  identity: string;
  observedAt: number;
  table?: HomeRankingContext['table'];
  verifiedStakes?: HomeRankingContext['verifiedStakes'];
}

interface EditionSelection {
  snapshot: HomeFeaturedSnapshot;
  beforeKickoff: Record<number, BeforeKickoff>;
  reasons: Array<HomeRankingScore & { fixtureId: number; adjustedScore: number }>;
  unmappedCompetitions: number[];
}

function identity(f: HomeFixture): string {
  return JSON.stringify([
    f.competitionId,
    f.seasonYear,
    f.kickoffAt,
    f.homeTeamId,
    f.awayTeamId,
    f.round,
  ]);
}

function nextMoroccoMidnight(day: string): number {
  const tomorrow = shiftDayKey(day, 1);
  const utc = Date.parse(`${tomorrow}T00:00:00Z`);
  // Find the local day boundary from the timezone rules rather than assuming a UTC offset.
  let before = utc - 12 * 3_600_000;
  let after = utc + 12 * 3_600_000;
  while (after - before > 1_000) {
    const middle = Math.floor((before + after) / 2);
    if (toSiteDateKey(new Date(middle)) < tomorrow) before = middle;
    else after = middle;
  }
  return Math.floor(after / 1_000) * 1_000;
}

function toFeatured(fixture: HomeFixture, competition: HomeCompetition): HomeFeaturedMatch {
  const { updatedAt: _updatedAt, ...card } = fixture;
  void _updatedAt;
  return { fixture: { ...card, kickoffAt: fixture.kickoffAt.toISOString() }, competition };
}

async function buildSelection(now: number, previous?: EditionSelection): Promise<EditionSelection> {
  const today = toSiteDateKey(new Date(now));
  const from = new Date(`${shiftDayKey(today, -2)}T00:00:00Z`);
  const to = new Date(`${shiftDayKey(today, 5)}T00:00:00Z`);
  const { fixtures, competitions } = await getHomeWindowFixtures(db, from, to);
  const competitionById = new Map(competitions.map((competition) => [competition.id, competition]));
  const lastDay = shiftDayKey(today, 3);
  const yesterday = shiftDayKey(today, -1);
  const pool = fixtures.flatMap((fixture) => {
    const day = toSiteDateKey(fixture.kickoffAt);
    if (!competitionById.has(fixture.competitionId) || day > lastDay || day < yesterday) return [];
    if (day < today && !isLive(fixture.statusCode)) return [];
    return [
      {
        ...fixture,
        awaitingUpdate: isLiveObservationStale(
          fixture.statusCode,
          fixture.minute,
          fixture.updatedAt ?? null,
          now,
        ),
      },
    ];
  });

  const contexts = await loadHomeRankingContexts(pool, now);
  const beforeKickoff: EditionSelection['beforeKickoff'] = {};
  const liveOrAwaitingKickoff = pool.some((fixture) => {
    if (isLive(fixture.statusCode)) return true;
    const elapsed = now - fixture.kickoffAt.getTime();
    // Keep checking at the live cadence just after the scheduled kickoff while the feed
    // confirms the start. A scheduled status still never qualifies as live.
    return fixture.statusCode === 'NS' && elapsed >= 0 && elapsed < KICKOFF_CONFIRMATION_MS;
  });
  let refreshAt = Math.min(
    nextMoroccoMidnight(today),
    now + (liveOrAwaitingKickoff ? LIVE_REFRESH_MS : IDLE_REFRESH_MS),
  );
  for (const fixture of pool) {
    const scheduled = fixture.statusCode === 'NS' && fixture.kickoffAt.getTime() > now;
    const facts = contexts.get(fixture.id);
    const matchIdentity = identity(fixture);
    const prior = previous?.beforeKickoff[fixture.id];
    if (scheduled) {
      refreshAt = Math.min(refreshAt, fixture.kickoffAt.getTime());
      if (facts?.table || facts?.verifiedStakes) {
        beforeKickoff[fixture.id] = {
          identity: matchIdentity,
          observedAt: now,
          table: facts.table,
          verifiedStakes: facts.verifiedStakes,
        };
      }
    } else if (
      prior?.identity === matchIdentity &&
      fixture.kickoffAt.getTime() - prior.observedAt <= MAX_PRE_KICKOFF_TABLE_AGE_MS
    ) {
      // Table context stays at kick-off. The current round and aggregate can still be corrected.
      beforeKickoff[fixture.id] = prior;
      contexts.set(fixture.id, {
        ...facts,
        table: prior.table,
        verifiedStakes: prior.verifiedStakes,
      });
    }
  }

  const ranked = selectHomeFeatured(pool, {
    now,
    incumbentId: previous?.snapshot.hero?.fixture.id,
    contexts,
  });
  const toCard = ({ fixture }: { fixture: HomeFixture }) =>
    toFeatured(fixture, competitionById.get(fixture.competitionId)!);
  const knownUnmapped = new Set(previous?.unmappedCompetitions);
  const newUnmapped = ranked.unmappedCompetitionIds.filter((id) => !knownUnmapped.has(id));
  if (newUnmapped.length) {
    console.warn('[homepage ranking] unmapped competitions', MOROCCO_RANKING_VERSION, newUnmapped);
  }
  return {
    snapshot: {
      observedAt: now,
      refreshAt,
      hero: ranked.hero ? toCard(ranked.hero) : null,
      upcoming: ranked.upcoming.map(toCard),
    },
    beforeKickoff,
    reasons: [ranked.hero, ...ranked.upcoming].flatMap((row) =>
      row
        ? [
            {
              fixtureId: row.fixture.id,
              adjustedScore: row.adjustedScore,
              ...row.score,
            },
          ]
        : [],
    ),
    unmappedCompetitions: [...knownUnmapped, ...newUnmapped],
  };
}

/** One published selection and incumbent for every visitor to the Morocco edition. */
export async function getHomeFeaturedSnapshot(): Promise<HomeFeaturedSnapshot | null> {
  if (process.env.CF_BUILD_NO_DB === '1') return null;
  const store = homeEditorialStore();
  const now = Date.now();
  const current = await store.read<EditionSelection>(STATE_KEY);
  if (current && current.value.snapshot.refreshAt > now) return current.value.snapshot;

  const lease = await store.read<number>(LEASE_KEY);
  const owner =
    (lease?.value ?? 0) <= now && (await store.write(LEASE_KEY, now + LEASE_MS, lease?.etag));
  if (owner) {
    try {
      // The previous holder may have published while this Worker was acquiring its lease.
      const latest = await store.read<EditionSelection>(STATE_KEY);
      if (latest && latest.value.snapshot.refreshAt > now) return latest.value.snapshot;
      const next = await buildSelection(now, latest?.value);
      if (await store.write(STATE_KEY, next, latest?.etag)) return next.snapshot;
    } catch (error) {
      if (!current) throw error;
      console.error('[homepage ranking] refresh failed');
      return current.value.snapshot;
    }
  }

  // When another Worker is refreshing, keep the last confirmed selection. Cold readers wait
  // briefly for that same edition instead of electing a different hero themselves.
  if (current)
    return (
      (await store.read<EditionSelection>(STATE_KEY))?.value.snapshot ?? current.value.snapshot
    );
  for (let attempt = 0; attempt < 12; attempt++) {
    const published = await store.read<EditionSelection>(STATE_KEY);
    if (published) return published.value.snapshot;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return null;
}
