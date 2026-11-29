/**
 * Shared match status detection.
 * Single source of truth — uses both statusCode and kickoffAt
 * to handle stale DB statuses (e.g. NS for matches already played).
 */

export type MatchState = 'live' | 'finished' | 'upcoming' | 'interrupted';

/** Upcoming / Live / Completed (Results) tabs — interrupted never counts as upcoming. */
export type MatchListBucket = 'live' | 'upcoming' | 'finished';

/** Exported arrays for SQL IN-clause reuse */
export const LIVE_CODES_ARRAY = ['1H', '2H', 'HT', 'ET', 'BT', 'P', 'LIVE', 'INT'] as const;
export const FINISHED_CODES_ARRAY = ['FT', 'AET', 'PEN', 'WO', 'AWD', 'CANC', 'ABD'] as const;
/**
 * Codes with no meaningful sporting result to display — the match didn't produce a score
 * (postponed/suspended) or was voided (cancelled/abandoned). List surfaces show a status label
 * instead of "FT" + a blank score. Note: AWD/WO carry an official score so they stay FINISHED;
 * INT stays LIVE (it's in LIVE_CODES for live-fixture polling).
 */
export const INTERRUPTED_CODES_ARRAY = ['PST', 'SUSP', 'CANC', 'ABD'] as const;
/** Scheduled, not started. The only statuses that belong in Upcoming lists. */
export const UPCOMING_CODES_ARRAY = ['NS', 'TBD'] as const;
/**
 * Terminal non-played statuses — never upcoming, even if kickoff is still in the future.
 * CANC/ABD are voided; PST is postponed (no kickoff to play); WO/AWD are awarded results.
 */
export const TERMINAL_NON_PLAYED_CODES_ARRAY = ['CANC', 'ABD', 'PST', 'WO', 'AWD'] as const;

/** Maps an interrupted status code to its `matchDetail` i18n key, or null if not interrupted. */
export function getMatchStatusLabelKey(statusCode: string): string | null {
  switch (statusCode) {
    case 'PST':
      return 'postponed';
    case 'SUSP':
      return 'suspended';
    case 'CANC':
      return 'cancelled';
    case 'ABD':
      return 'abandoned';
    default:
      return null;
  }
}

/**
 * `matchDetail` / `matchCentre.board` key for the status badge.
 * FT-family keys are only used when both goals are present.
 */
export type MatchStatusLabelKey =
  | 'fullTime'
  | 'extraTime'
  | 'penalties'
  | 'postponed'
  | 'cancelled'
  | 'abandoned'
  | 'suspended'
  | 'interrupted'
  | 'awarded'
  | 'walkover'
  | 'tbd';

export type MatchStatusPresentation =
  | { kind: 'live' }
  | { kind: 'scheduled' }
  | { kind: 'status'; labelKey: MatchStatusLabelKey; showScore: boolean };

const SCORED_RESULT_LABELS = new Set<MatchStatusLabelKey>([
  'fullTime',
  'extraTime',
  'penalties',
  'awarded',
  'walkover',
]);

const NON_PLAYED_LABELS: Record<string, MatchStatusLabelKey> = {
  PST: 'postponed',
  CANC: 'cancelled',
  ABD: 'abandoned',
  SUSP: 'suspended',
  TBD: 'tbd',
};

function bothScores(home: number | null | undefined, away: number | null | undefined): boolean {
  return home != null && away != null;
}

/**
 * Label for a fixture. Non-played codes (PST, CANC, ABD, SUSP, INT, TBD, and the
 * mixed-case `Canc` stored on a few rows) keep their own label. NS and any other
 * code that is not a real finish stay scheduled — a past kickoff must not become
 * "FT". FT / AET / PEN, and AWD / WO, only take a result label when both goals
 * are stored; a finish code with null goals stays scheduled.
 */
export function presentMatchStatus(
  statusCode: string,
  scores: { home: number | null | undefined; away: number | null | undefined },
): MatchStatusPresentation {
  const scored = bothScores(scores.home, scores.away);
  if (statusCode === 'INT') {
    return { kind: 'status', labelKey: 'interrupted', showScore: scored };
  }
  if (LIVE_CODES.has(statusCode)) return { kind: 'live' };

  const code = statusCode.toUpperCase();
  if (code === 'FT' || code === 'AET' || code === 'PEN') {
    if (!scored) return { kind: 'scheduled' };
    const labelKey: MatchStatusLabelKey =
      code === 'AET' ? 'extraTime' : code === 'PEN' ? 'penalties' : 'fullTime';
    return { kind: 'status', labelKey, showScore: true };
  }
  if (code === 'AWD' || code === 'WO') {
    return {
      kind: 'status',
      labelKey: code === 'AWD' ? 'awarded' : 'walkover',
      showScore: scored,
    };
  }
  const nonPlayed = NON_PLAYED_LABELS[code];
  if (nonPlayed) return { kind: 'status', labelKey: nonPlayed, showScore: scored };
  return { kind: 'scheduled' };
}

/** A result label that should show the scoreline (FT, AET, PEN, or AWD/WO with goals). */
export function isScoredResult(presentation: MatchStatusPresentation): boolean {
  return (
    presentation.kind === 'status' &&
    presentation.showScore &&
    SCORED_RESULT_LABELS.has(presentation.labelKey)
  );
}

/** Header / list phase. Independent of the kickoff-passed bucket in `getMatchState`. */
export type MatchDisplayPhase = 'upcoming' | 'live' | 'halftime' | 'finished' | 'interrupted';

export function matchDisplayPhase(
  statusCode: string,
  scores: { home: number | null | undefined; away: number | null | undefined },
): MatchDisplayPhase {
  if (statusCode === 'HT') return 'halftime';
  const presentation = presentMatchStatus(statusCode, scores);
  if (presentation.kind === 'live') return 'live';
  if (presentation.kind === 'scheduled') return 'upcoming';
  if (isScoredResult(presentation)) return 'finished';
  return 'interrupted';
}
/**
 * Subset of FINISHED that produced a meaningful sporting result and should count toward
 * standings / scorer aggregations. Excludes CANC + ABD (no winner determined).
 * WO + AWD ARE included because forfeits and awarded results both yield an official score.
 */
export const SCORED_STATUSES_ARRAY = ['FT', 'AET', 'PEN', 'WO', 'AWD'] as const;

const LIVE_CODES = new Set<string>(LIVE_CODES_ARRAY);
const FINISHED_CODES = new Set<string>(FINISHED_CODES_ARRAY);
const INTERRUPTED_CODES = new Set<string>(INTERRUPTED_CODES_ARRAY);

export function getMatchState(statusCode: string, kickoffAt: Date, now?: Date): MatchState {
  if (LIVE_CODES.has(statusCode)) return 'live';
  // Before FINISHED / the kickoff-passed fallback: these produced no score to show.
  if (INTERRUPTED_CODES.has(statusCode)) return 'interrupted';
  if (FINISHED_CODES.has(statusCode)) return 'finished';
  // Status not updated but kickoff already passed — treat as finished.
  // `now` is passed by static-prerenderable server callers (TTL-bounded via
  // getCachedNow); omitted on the client, where a live `new Date()` is fine.
  if (kickoffAt <= (now ?? new Date())) return 'finished';
  return 'upcoming';
}

/**
 * Tab bucket for match lists (team Upcoming/Live/Completed, cup Upcoming/Results, etc.).
 * Upcoming is only NS/TBD (or any other non-terminal code) with kickoff still ahead.
 * Interrupted (CANC/ABD/PST/SUSP) and finished (FT/AET/PEN/WO/AWD) go to Completed/Results
 * so cancelled fixtures never appear as a future kickoff.
 */
export function getMatchListBucket(
  statusCode: string,
  kickoffAt: Date,
  now?: Date,
): MatchListBucket {
  const state = getMatchState(statusCode, kickoffAt, now);
  if (state === 'live') return 'live';
  if (state === 'upcoming') return 'upcoming';
  return 'finished';
}

export function isLive(statusCode: string): boolean {
  return LIVE_CODES.has(statusCode);
}

export function isFinished(statusCode: string, kickoffAt?: Date): boolean {
  if (FINISHED_CODES.has(statusCode)) return true;
  if (kickoffAt && kickoffAt <= new Date()) return true;
  return false;
}

export function formatLiveMinute(
  minute: number | null | undefined,
  extra?: number | null,
  locale?: string,
) {
  if (minute == null) return null;
  return `${minute.toLocaleString(locale)}${extra && extra > 0 ? `+${extra.toLocaleString(locale)}` : ''}′`;
}

export function isAtEndOfPlay(statusCode: string, minute: number | null) {
  return (
    ((statusCode === '2H' || statusCode === 'LIVE') && (minute ?? 0) >= 90) ||
    (statusCode === 'ET' && (minute ?? 0) >= 120)
  );
}

/** The provider owns the phase. Old in-play observations need a freshness label. */
export function isLiveObservationStale(
  statusCode: string,
  minute: number | null,
  updatedAt: Date | null,
  now: number,
): boolean {
  return (
    ['1H', '2H', 'ET', 'LIVE'].includes(statusCode) &&
    now - (updatedAt?.getTime() ?? 0) >= (isAtEndOfPlay(statusCode, minute) ? 90_000 : 240_000)
  );
}
