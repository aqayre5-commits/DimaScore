/** Display and grouping rules for the untrimmed daily homepage fixture list. */
import type { FixtureWithTeams } from '@/lib/db/queries';
import { getMatchState, isLive } from '@/lib/match-status';
import { toSiteDateKey, SITE_TZ } from '@/lib/utils/date';

export interface HomeFixture extends FixtureWithTeams {
  competitionId: number;
  seasonYear: number;
  minute: number | null;
  updatedAt?: Date | null;
  scoreRevision?: number;
  eventsRevision?: number;
}

export interface HomeCompetition {
  id: number;
  slug: string;
  name: Record<string, string>;
  type: string | null;
  countryCode: string | null;
  logoUrl: string | null;
  displayPriority: number;
}

export type HomeFilter = 'all' | 'live' | 'upcoming' | 'finished';

const asDate = (v: Date | string) => (v instanceof Date ? v : new Date(v));
const time = (f: { kickoffAt: Date | string }) => asDate(f.kickoffAt).getTime();

export function homeDayKey(f: { kickoffAt: Date | string }): string {
  return toSiteDateKey(asDate(f.kickoffAt), SITE_TZ);
}

/** YYYY-MM-DD ± n days (calendar arithmetic on the key itself, no time zone involved). */
export function shiftDayKey(key: string, n: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function homeState(
  f: HomeFixture,
  now: Date,
): 'live' | 'upcoming' | 'finished' | 'interrupted' {
  return getMatchState(f.statusCode, asDate(f.kickoffAt), now) as
    | 'live'
    | 'upcoming'
    | 'finished'
    | 'interrupted';
}

export function filterHome(fixtures: HomeFixture[], filter: HomeFilter, now: Date): HomeFixture[] {
  if (filter === 'all') return fixtures;
  return fixtures.filter((f) => {
    const s = homeState(f, now);
    if (filter === 'live') return s === 'live';
    if (filter === 'upcoming') return s === 'upcoming';
    return s === 'finished' || s === 'interrupted';
  });
}

export interface HomeGroup {
  competitionId: number;
  fixtures: HomeFixture[];
}

/**
 * Every competition on the day, one group each: pinned competitions first, then the editorial
 * order (`rank`), then the competition's display priority, then id. Matches by kick-off.
 */
export function groupByCompetition(
  fixtures: HomeFixture[],
  pinned: ReadonlySet<number>,
  rank: (id: number) => number,
  priority: (id: number) => number,
): HomeGroup[] {
  const map = new Map<number, HomeFixture[]>();
  for (const f of fixtures) {
    const list = map.get(f.competitionId) ?? [];
    list.push(f);
    map.set(f.competitionId, list);
  }
  return [...map.entries()]
    .map(([competitionId, list]) => ({
      competitionId,
      fixtures: list.slice().sort((a, b) => time(a) - time(b) || a.id - b.id),
    }))
    .sort(
      (a, b) =>
        (pinned.has(a.competitionId) ? 0 : 1) - (pinned.has(b.competitionId) ? 0 : 1) ||
        rank(a.competitionId) - rank(b.competitionId) ||
        priority(a.competitionId) - priority(b.competitionId) ||
        a.competitionId - b.competitionId,
    );
}

/** Default league for "Live standings": one with a live match, else one playing that day. */
export function pickStandingsLeague(
  options: number[],
  dayFixtures: HomeFixture[],
  now: Date,
): number | null {
  const live = new Set(dayFixtures.filter((f) => isLive(f.statusCode)).map((f) => f.competitionId));
  const playing = new Set(dayFixtures.map((f) => f.competitionId));
  void now;
  return (
    options.find((id) => live.has(id)) ??
    options.find((id) => playing.has(id)) ??
    options[0] ??
    null
  );
}

/** Editorial rank from an ordered id list; unknown ids sort after it. */
export function rankFrom(order: readonly number[]): (id: number) => number {
  const at = new Map(order.map((id, i) => [id, i]));
  return (id) => at.get(id) ?? order.length + 1;
}
