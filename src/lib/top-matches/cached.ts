/**
 * Top matches: the cached entry points the pages call. Each is a `'use cache'` function with
 * `cacheLife('minutes')` (the same profile as the Home window), and each takes its own clock, so
 * every request inside the window sees the same order. No per-user input: personalisation is off.
 */
import { and, eq, gt, inArray, ne, or } from 'drizzle-orm';
import { cacheLife } from 'next/cache';
import { db } from '@/lib/db/client';
import * as schema from '@/lib/db/schema';
import type { TeamSnapshot } from '@/lib/db/queries-hydrate';
import { getLionsAbroadFixtureCounts } from '@/lib/db/queries/lions-abroad';
import type { HomeCompetition } from '@/lib/home/model';
import {
  loadFixtures,
  poolWhere,
  scoreCompetitionFixtures,
  scoreFixtures,
  type PoolFixture,
} from './load';
import { composeCompetitionBox, composeMatchRelated, composeTeamTop, isStrong } from './compose';
import { rankScored, toRankedItem, type Scored, type StandingRowLike } from './score';
import { pickWithinCaps, type RankedItem } from './select';

const lionsMap = async () =>
  new Map(Object.entries(await getLionsAbroadFixtureCounts()).map(([k, v]) => [Number(k), v]));

/** Every upcoming fixture of the next 7 days, scored and ranked (no fixture data: ids and numbers). */
export async function getScoredPool(): Promise<{ nowMs: number; ranked: Scored[] }> {
  'use cache';
  cacheLife('minutes');
  const now = new Date();
  const [{ fixtures, competitions }, lions] = await Promise.all([
    loadFixtures(db, poolWhere(now)),
    lionsMap(),
  ]);
  const scored = await scoreFixtures(db, fixtures, competitions, now, lions);
  return { nowMs: now.getTime(), ranked: rankScored(scored) };
}

export interface HomeTopItem {
  fixture: PoolFixture;
  item: RankedItem;
}

/** Home: the 30 best-ranked upcoming matches with their fixture data. The page picks 3 from them. */
export async function getHomeTopPool(): Promise<{
  nowMs: number;
  items: HomeTopItem[];
  competitions: HomeCompetition[];
}> {
  'use cache';
  cacheLife('minutes');
  const pool = await getScoredPool();
  const top = pool.ranked.slice(0, 30);
  if (top.length === 0) return { nowMs: pool.nowMs, items: [], competitions: [] };
  const { fixtures, competitions } = await loadFixtures(
    db,
    inArray(
      schema.fixtures.id,
      top.map((s) => s.id),
    ),
  );
  const byId = new Map(fixtures.map((f) => [f.id, f]));
  const items: HomeTopItem[] = [];
  for (const s of top) {
    const fixture = byId.get(s.id);
    if (fixture) items.push({ fixture, item: toRankedItem(s, pool.nowMs) });
  }
  return { nowMs: pool.nowMs, items, competitions };
}

export interface TopCard {
  scored: Scored;
  fixture: PoolFixture;
  competition: HomeCompetition | null;
}

async function cardsFor(scored: readonly Scored[]): Promise<TopCard[]> {
  if (scored.length === 0) return [];
  const { fixtures, competitions } = await loadFixtures(
    db,
    inArray(
      schema.fixtures.id,
      scored.map((s) => s.id),
    ),
  );
  const fx = new Map(fixtures.map((f) => [f.id, f]));
  const comps = new Map(competitions.map((c) => [c.id, c]));
  return scored.flatMap((s) => {
    const fixture = fx.get(s.id);
    return fixture ? [{ scored: s, fixture, competition: comps.get(s.competitionId) ?? null }] : [];
  });
}

/** Competition page: the best strong matches of other competitions (up to 3, one each). */
export async function getOtherCompetitionTop(
  excludeCompetitionId: number,
): Promise<{ nowMs: number; cards: TopCard[] }> {
  'use cache';
  cacheLife('minutes');
  const pool = await getScoredPool();
  const picked = pickWithinCaps(
    pool.ranked.filter((s) => s.competitionId !== excludeCompetitionId && isStrong(s)),
    { limit: 3, perCompetition: 1, perClub: 2 },
  );
  return { nowMs: pool.nowMs, cards: await cardsFor(picked) };
}

/** Team page: up to 2 top matches besides the team's own game (its league first, then anywhere). */
export async function getTeamTopMatches(
  teamId: number,
  leagueId: number | null,
): Promise<TopCard[]> {
  'use cache';
  cacheLife('minutes');
  const pool = await getScoredPool();
  return cardsFor(composeTeamTop(pool.ranked, teamId, leagueId));
}

export interface RelatedCard {
  id: number;
  kickoffAt: string;
  home: TeamSnapshot | null;
  away: TeamSnapshot | null;
}

/** Match page: 3 related matches (each team's next game, then same competition, then anywhere). */
export async function getMatchRelated(
  fixtureId: number,
  competitionId: number,
  homeTeamId: number,
  awayTeamId: number,
): Promise<RelatedCard[]> {
  'use cache';
  cacheLife('minutes');
  const pool = await getScoredPool();
  const now = new Date(pool.nowMs);
  // Each team's next game, whenever it is (it can be beyond the 7-day pool).
  const next = await loadFixtures(
    db,
    and(
      eq(schema.fixtures.statusCode, 'NS'),
      gt(schema.fixtures.kickoffAt, now),
      ne(schema.fixtures.id, fixtureId),
      or(
        inArray(schema.fixtures.homeTeamId, [homeTeamId, awayTeamId]),
        inArray(schema.fixtures.awayTeamId, [homeTeamId, awayTeamId]),
      ),
    ),
    40,
  );
  const nextOf = (teamId: number) =>
    next.fixtures.find((f) => f.homeTeam?.id === teamId || f.awayTeam?.id === teamId);
  const nextFx = [nextOf(homeTeamId), nextOf(awayTeamId)].filter(
    (f, i, a): f is PoolFixture => !!f && a.findIndex((x) => x?.id === f.id) === i,
  );
  const lions = await lionsMap();
  const teamNext = await scoreFixtures(db, nextFx, next.competitions, now, lions);
  const chosen = composeMatchRelated(
    teamNext,
    pool.ranked.filter((s) => s.competitionId === competitionId),
    pool.ranked,
    fixtureId,
  );
  const hydrated = new Map(next.fixtures.map((f) => [f.id, f]));
  const missing = chosen.filter((s) => !hydrated.has(s.id));
  if (missing.length > 0) {
    const more = await loadFixtures(
      db,
      inArray(
        schema.fixtures.id,
        missing.map((s) => s.id),
      ),
    );
    for (const f of more.fixtures) hydrated.set(f.id, f);
  }
  return chosen.flatMap((s) => {
    const f = hydrated.get(s.id);
    return f
      ? [
          {
            id: f.id,
            kickoffAt: new Date(f.kickoffAt).toISOString(),
            home: f.homeTeam,
            away: f.awayTeam,
          },
        ]
      : [];
  });
}

export interface CompetitionTop {
  /** Fixture ids in the order the three cards are shown (best first). */
  order: number[];
  /** The cards that come from other competitions (they are not in the page's own fixtures). */
  elsewhere: TopCard[];
}

/**
 * Competition page, running season: 2 cards from this competition (its next 14 days, the hero left
 * out) and 1 from elsewhere, in score order. The page's fixtures and standings are already loaded
 * and cached by the caller, so this adds no query for the in-competition part.
 */
export async function getCompetitionTopMatches(opts: {
  competition: { id: number; type: string | null };
  seasonYear: number;
  fixtures: Parameters<typeof scoreCompetitionFixtures>[0]['fixtures'];
  standings: readonly StandingRowLike[];
  heroId: number | null;
}): Promise<CompetitionTop> {
  const [others, lions] = await Promise.all([
    getOtherCompetitionTop(opts.competition.id),
    lionsMap(),
  ]);
  const inCompetition = rankScored(
    scoreCompetitionFixtures({
      fixtures: opts.fixtures,
      competition: opts.competition,
      seasonYear: opts.seasonYear,
      standings: opts.standings,
      now: new Date(others.nowMs),
      lions,
      excludeId: opts.heroId,
      days: 14,
    }),
  );
  const box = composeCompetitionBox(
    inCompetition,
    others.cards.map((c) => c.scored),
  );
  const own = new Set(inCompetition.map((s) => s.id));
  return {
    order: box.map((s) => s.id),
    elsewhere: others.cards.filter(
      (c) => box.some((s) => s.id === c.scored.id) && !own.has(c.scored.id),
    ),
  };
}
