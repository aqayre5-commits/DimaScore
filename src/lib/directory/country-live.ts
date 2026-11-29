import type { CountryDirectoryFixture } from './country';
import type { LiveFixturePatch } from '@/lib/realtime/live-types';
import {
  FINISHED_CODES_ARRAY,
  INTERRUPTED_CODES_ARRAY,
  LIVE_CODES_ARRAY,
  UPCOMING_CODES_ARRAY,
} from '@/lib/match-status';
import type { CountryDirectoryStatus } from '@/lib/seo/country-directory-url';

const liveCodes = new Set<string>(LIVE_CODES_ARRAY);
const resultCodes = new Set<string>([...FINISHED_CODES_ARRAY, ...INTERRUPTED_CODES_ARRAY]);
const upcomingCodes = new Set<string>(UPCOMING_CODES_ARRAY);

/** Accept newer snapshots and explicit score corrections without replacing the fixture's identity. */
export function updatedCountryFixture<Fixture extends CountryDirectoryFixture>(
  fixture: Fixture,
  patch?: LiveFixturePatch,
): Fixture {
  if (!patch || (patch.liveRevision ?? 0) < (fixture.liveRevision ?? 0)) return fixture;

  return {
    ...fixture,
    liveRevision: patch.liveRevision ?? fixture.liveRevision,
    scoreRevision: patch.scoreRevision ?? fixture.scoreRevision,
    eventsRevision: patch.eventsRevision ?? fixture.eventsRevision,
    awaitingUpdate:
      patch.awaitingUpdate ?? (patch.statusCode === fixture.statusCode && fixture.awaitingUpdate),
    statusCode: patch.statusCode,
    minute: patch.minute,
    extraMinute: patch.extraMinute,
    homeScore: patch.homeScore,
    awayScore: patch.awayScore,
    homeScorePen: patch.homeScorePen,
    awayScorePen: patch.awayScorePen,
  };
}

/** An old scheduled fixture does not become a result merely because its kickoff passed. */
export function countryFixturePhase(
  fixture: Pick<CountryDirectoryFixture, 'statusCode' | 'kickoffAt'>,
  now: number,
): CountryDirectoryStatus | null {
  const code = fixture.statusCode.toUpperCase();
  if (liveCodes.has(code)) return 'live';
  if (resultCodes.has(code)) return 'results';
  return upcomingCodes.has(code) && fixture.kickoffAt.getTime() > now ? 'upcoming' : null;
}
