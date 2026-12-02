import { normalizeTieRound } from '@/lib/competitions/tie';
import { getCompetitionFormat } from '@/lib/competitions/formats';
import { LIVE_CODES_ARRAY } from '@/lib/match-status';
import { toSiteDateKey } from '@/lib/utils/date';
import { homeDayKey, shiftDayKey } from './model';
import {
  getMoroccoCompetitionProfile,
  moroccoNationalCategory,
  moroccoRivalryPoints,
  moroccoTeamAppeal,
} from './ranking-morocco';

type RankingTeam = {
  countryCode: string | null;
  isNational: boolean | null;
  nationalCategory?: 'men' | 'women' | null;
  ageGroup?: number | null;
};

export interface HomeRankingFixture {
  id: number;
  competitionId: number;
  seasonYear?: number;
  kickoffAt: Date | string | null;
  statusCode: string;
  round: string | null;
  homeTeamId: number | null;
  awayTeamId: number | null;
  homeTeam?: RankingTeam | null;
  awayTeam?: RankingTeam | null;
  homeScore?: number | null;
  awayScore?: number | null;
  minute?: number | null;
  extraMinute?: number | null;
  homeScorePen?: number | null;
  awayScorePen?: number | null;
  liveRevision?: number | null;
  scoreRevision?: number | null;
  eventsRevision?: number | null;
  updatedAt?: Date | string | number | null;
  awaitingUpdate?: boolean;
  usableMatchCentre?: boolean;
}

export type HomeRankingStage =
  | 'ordinary'
  | 'preliminary'
  | 'preliminary-playoff'
  | 'qualifying-playoff'
  | 'playoff'
  | 'r64'
  | 'r32'
  | 'r16'
  | 'quarter-final'
  | 'semi-final'
  | 'third-place'
  | 'final';

interface PreMatchPosition {
  rank: number;
  played: number;
}

export interface HomeRankingContext {
  /** An edition-specific stage, when the provider label needs an override. */
  stage?: HomeRankingStage;
  /** Supply only when the edition format and the dated fixtures identify the leg. */
  leg?: 1 | 2;
  /** Absolute goal difference in the tie immediately before this leg. */
  aggregateGoalDifference?: number | null;
  /** Verified table as of kick-off, without any provisional in-play points. */
  table?: { gamesPerTeam: number; home: PreMatchPosition; away: PreMatchPosition };
  verifiedStakes?: 'clinch' | 'decisive';
}

export interface HomeRankingScore {
  base: number;
  local: number;
  teams: number;
  stage: number;
  stakes: number;
  priority: 0 | 1 | 2;
  raw: number;
  competitionMapped: boolean;
}

interface RankedHomeFixture<T> {
  fixture: T;
  score: HomeRankingScore;
  adjustedScore: number;
}

interface HomeFeatureSelection<T> {
  hero: RankedHomeFixture<T> | null;
  upcoming: RankedHomeFixture<T>[];
  unmappedCompetitionIds: number[];
}

const LIVE = new Set<string>(LIVE_CODES_ARRAY.filter((status) => status !== 'INT'));
const RESULT = new Set(['FT', 'AET', 'PEN']);
const HERO_FLOOR = 40;
const UPCOMING_FLOOR = 34;
const INCUMBENT_LEAD = 5;
const DIVERSITY_COST = 4;

const STAGE_VALUES: Record<HomeRankingStage, number> = {
  ordinary: 0,
  preliminary: 0,
  'preliminary-playoff': 4,
  'qualifying-playoff': 10,
  playoff: 4,
  r64: 0,
  r32: 2,
  r16: 5,
  'quarter-final': 10,
  'semi-final': 16,
  'third-place': 2,
  final: 24,
};

const CUP_ROUNDS: Record<string, HomeRankingStage> = {
  'round of 128': 'r64',
  'round of 64': 'r64',
  'round of 32': 'r32',
  '16th finals': 'r32',
  'round of 16': 'r16',
  '8th finals': 'r16',
  'quarter-final': 'quarter-final',
  'quarter-finals': 'quarter-final',
  'quarter final': 'quarter-final',
  'quarter finals': 'quarter-final',
  'semi-final': 'semi-final',
  'semi-finals': 'semi-final',
  'semi final': 'semi-final',
  'semi finals': 'semi-final',
  '3rd place': 'third-place',
  '3rd place final': 'third-place',
  'third place': 'third-place',
  '3rd place playoff': 'third-place',
  '3rd place play-off': 'third-place',
  final: 'final',
  'knockout play-offs': 'playoff',
  'knockout round play-offs': 'playoff',
  'knockout round playoffs': 'playoff',
  'play-offs': 'playoff',
  playoffs: 'playoff',
};

type Profile = ReturnType<typeof getMoroccoCompetitionProfile>;

// These editions send play-off final winners straight to the finals tournament.
// A regional play-off can also feed another qualifier, so a bare label is insufficient.
const DIRECT_QUALIFICATION_FINALS = new Set(['32:2026', '37:2026', '960:2024']);

function profileFor(fixture: HomeRankingFixture): Profile {
  const mapped = getMoroccoCompetitionProfile(fixture.competitionId);
  if (mapped.format !== 'unmapped') return mapped;
  const format = getCompetitionFormat(fixture.competitionId, fixture.seasonYear);
  if (format?.kind === 'domestic-cup') return { base: 16, format: 'cup', clubPreliminaryBase: 12 };
  return mapped;
}

function fixtureStage(fixture: HomeRankingFixture, profile: Profile): HomeRankingStage {
  const label = normalizeTieRound(
    (fixture.round ?? '').replace(/\s*[-–]\s*(?:first|second|1st|2nd) leg$/i, ''),
  );
  if (profile.format === 'unmapped' || profile.format === 'friendly') return 'ordinary';

  if (profile.format === 'league') {
    if (/^(?:promotion|relegation|championship) play-?offs?\s*-\s*final$/.test(label))
      return 'final';
    if (/^(?:promotion|relegation|championship) play-?offs?$/.test(label)) return 'playoff';
    return 'ordinary';
  }

  if (/^(?:final |\d+(?:st|nd|rd|th) )?(?:preliminary|qualifying) rounds?$/.test(label))
    return 'preliminary';
  if (profile.cafClub && /^(?:1st|2nd) round$/.test(label)) return 'preliminary';

  if (profile.format === 'qualifying') {
    if (
      DIRECT_QUALIFICATION_FINALS.has(`${fixture.competitionId}:${fixture.seasonYear}`) &&
      /^(?:(?:qualifying |qualification )?play-?offs?\s*-\s*)?finals?$/.test(label)
    )
      return 'qualifying-playoff';
    return /^(?:qualifying |qualification |knockout (?:round )?)?play-?offs?(?:\s*-\s*.+)?$/.test(
      label,
    )
      ? 'playoff'
      : 'ordinary';
  }
  if (
    (profile.format === 'finals' && /^(?:qualifying|qualification) play-?offs?$/.test(label)) ||
    (profile.internationalClub &&
      profile.clubPreliminaryBase &&
      /^play-?offs?(?: round)?$/.test(label))
  ) {
    return 'preliminary-playoff';
  }
  return CUP_ROUNDS[label] ?? 'ordinary';
}

export function rankedFixtureStage(fixture: HomeRankingFixture): HomeRankingStage {
  return fixtureStage(fixture, profileFor(fixture));
}

const KNOCKOUT = new Set<HomeRankingStage>([
  'r64',
  'r32',
  'r16',
  'quarter-final',
  'semi-final',
  'third-place',
  'final',
  'playoff',
]);

function knownId(id: number | null | undefined): id is number {
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0;
}

function isMoroccanClub(team: RankingTeam | null | undefined): boolean {
  return team?.countryCode === 'MA' && team.isNational === false;
}

function localNationalCategory(
  id: number,
  team: RankingTeam | null | undefined,
  profile: Profile,
): 'senior' | 'youth' | undefined {
  const mapped = moroccoNationalCategory(id);
  if (mapped) return mapped;
  if (team?.countryCode !== 'MA' || !team.isNational) return undefined;
  if (profile.olympic || team.ageGroup === 17 || team.ageGroup === 20 || team.ageGroup === 23)
    return 'youth';
  if (team.ageGroup === null && team.nationalCategory != null) return 'senior';
}

function leagueTablePoints(table: HomeRankingContext['table']): number {
  if (!table || !knownId(table.gamesPerTeam)) return 0;
  const completed = Math.min(8, Math.ceil(table.gamesPerTeam / 3));
  if (
    Object.values({ home: table.home, away: table.away }).some(
      ({ rank, played }) => !knownId(rank) || !Number.isInteger(played) || played < completed,
    )
  )
    return 0;
  const top = Math.min(table.home.rank, table.away.rank);
  const bottom = Math.max(table.home.rank, table.away.rank);
  return bottom <= 4 ? 8 : top <= 2 ? 4 : 0;
}

export function scoreHomeFixture(
  fixture: HomeRankingFixture,
  context: HomeRankingContext = {},
): HomeRankingScore {
  const profile = profileFor(fixture);
  const currentStage = context.stage ?? fixtureStage(fixture, profile);
  const preliminary = currentStage === 'preliminary' || currentStage === 'preliminary-playoff';
  const qualifying = preliminary || currentStage === 'qualifying-playoff';
  let base = profile.base;
  if (qualifying && profile.format === 'finals') base = profile.qualifierBase ?? base;
  if (preliminary && profile.clubPreliminaryBase) base = profile.clubPreliminaryBase;
  if (profile.superCup) base = 18;

  const homeId = fixture.homeTeamId ?? 0;
  const awayId = fixture.awayTeamId ?? 0;
  const categories = [
    localNationalCategory(homeId, fixture.homeTeam, profile),
    localNationalCategory(awayId, fixture.awayTeam, profile),
  ];
  const senior = categories.includes('senior');
  const youth = categories.includes('youth');
  const localClub = isMoroccanClub(fixture.homeTeam) || isMoroccanClub(fixture.awayTeam);

  let local = 0;
  if (profile.format === 'friendly') {
    if (profile.internationalFriendly) local = senior ? 10 : youth ? 5 : 0;
  } else if (senior) local = 26;
  else if (youth) local = 22;
  else if (profile.internationalClub && localClub) local = 12;

  const homeAppeal = categories[0] ? 0 : moroccoTeamAppeal(homeId);
  const awayAppeal = categories[1] ? 0 : moroccoTeamAppeal(awayId);
  const teams = Math.max(homeAppeal, awayAppeal) + Math.floor(Math.min(homeAppeal, awayAppeal) / 2);

  let stage = STAGE_VALUES[currentStage];
  if (context.leg === 1) stage = Math.floor(0.8 * stage);
  if (
    context.leg === 2 &&
    context.aggregateGoalDifference != null &&
    Math.abs(context.aggregateGoalDifference) <= 1 &&
    currentStage !== 'ordinary'
  )
    stage += 2;
  stage = Math.min(base, profile.superCup ? 4 : stage);

  const curated =
    context.verifiedStakes === 'clinch' ? 16 : context.verifiedStakes === 'decisive' ? 10 : 0;
  const table = profile.format === 'league' ? leagueTablePoints(context.table) : 0;
  const stakes = Math.max(curated, table, moroccoRivalryPoints(homeId, awayId));

  let priority: HomeRankingScore['priority'] = 0;
  if (
    (profile.worldCup && currentStage === 'final') ||
    (profile.moroccoProtected && senior && KNOCKOUT.has(currentStage))
  )
    priority = 2;
  else if (currentStage === 'final' && (profile.protectedFinal || (profile.cafClub && localClub)))
    priority = 1;

  return {
    base,
    local,
    teams,
    stage,
    stakes,
    priority,
    raw: base + local + teams + stage + stakes,
    competitionMapped: profile.format !== 'unmapped',
  };
}

function instant(value: Date | string | number | null | undefined): number {
  if (value == null) return NaN;
  return new Date(value).getTime();
}

function canonicalRecord(fixture: HomeRankingFixture): string {
  return JSON.stringify([
    fixture.kickoffAt,
    fixture.competitionId,
    fixture.homeTeamId,
    fixture.awayTeamId,
    fixture.statusCode,
    fixture.homeScore,
    fixture.awayScore,
    fixture.homeScorePen,
    fixture.awayScorePen,
    fixture.round,
    fixture.minute,
    fixture.extraMinute,
    fixture.awaitingUpdate,
    fixture.usableMatchCentre,
  ]);
}

function compareRecency(a: HomeRankingFixture, b: HomeRankingFixture): number {
  const aUpdated = instant(a.updatedAt);
  const bUpdated = instant(b.updatedAt);
  return (
    (a.liveRevision ?? -1) - (b.liveRevision ?? -1) ||
    (Number.isFinite(aUpdated) ? aUpdated : -1) - (Number.isFinite(bUpdated) ? bUpdated : -1) ||
    (a.scoreRevision ?? -1) - (b.scoreRevision ?? -1) ||
    (a.eventsRevision ?? -1) - (b.eventsRevision ?? -1) ||
    canonicalRecord(a).localeCompare(canonicalRecord(b), 'en')
  );
}

/** The latest record wins before eligibility is applied, including cancellations and reschedules. */
export function latestHomeFixtures<T extends HomeRankingFixture>(fixtures: readonly T[]): T[] {
  const byId = new Map<number, T>();
  for (const fixture of fixtures) {
    const prior = byId.get(fixture.id);
    if (!prior || compareRecency(fixture, prior) > 0) byId.set(fixture.id, fixture);
  }
  return [...byId.values()];
}

type Candidate<T> = RankedHomeFixture<T> & {
  kickoff: number;
  day: string;
  state: 'live' | 'scheduled' | 'result';
};

function candidateState(
  fixture: HomeRankingFixture,
  kickoff: number,
  now: number,
): Candidate<HomeRankingFixture>['state'] | null {
  if (
    !knownId(fixture.id) ||
    !Number.isFinite(kickoff) ||
    !knownId(fixture.homeTeamId) ||
    !knownId(fixture.awayTeamId) ||
    fixture.homeTeamId === fixture.awayTeamId ||
    fixture.homeTeam === null ||
    fixture.awayTeam === null ||
    fixture.usableMatchCentre === false ||
    fixture.awaitingUpdate
  )
    return null;
  const status = fixture.statusCode.trim().toUpperCase();
  if (LIVE.has(status)) return 'live';
  if (status === 'NS' && kickoff > now) return 'scheduled';
  if (
    RESULT.has(status) &&
    kickoff <= now &&
    fixture.homeScore != null &&
    fixture.awayScore != null
  )
    return 'result';
  return null;
}

const chronological = <T extends HomeRankingFixture>(a: Candidate<T>, b: Candidate<T>) =>
  a.kickoff - b.kickoff || a.fixture.id - b.fixture.id;

const compareImportance = <T extends HomeRankingFixture>(a: Candidate<T>, b: Candidate<T>) =>
  b.score.priority - a.score.priority || b.score.raw - a.score.raw || chronological(a, b);

const passesFloor = ({ score }: RankedHomeFixture<HomeRankingFixture>, floor: number) =>
  score.priority > 0 || score.raw >= floor;

function selectHero<T extends HomeRankingFixture>(
  candidates: Candidate<T>[],
  today: string,
  incumbentId: number | null | undefined,
  floor: number,
): Candidate<T> | null {
  const qualifying = candidates.filter((f) => f.state === 'live' && passesFloor(f, floor));
  const challenger = qualifying[0];
  if (challenger) {
    const incumbent = qualifying.find((f) => f.fixture.id === incumbentId);
    if (
      incumbent &&
      challenger.score.priority === incumbent.score.priority &&
      challenger.score.raw < incumbent.score.raw + INCUMBENT_LEAD
    )
      return incumbent;
    return challenger;
  }

  const todayFixtures = candidates.filter((f) => f.day === today);
  const scheduled = todayFixtures.filter((f) => f.state === 'scheduled');
  const completed = todayFixtures.filter((f) => f.state === 'result');
  return (
    scheduled.find((f) => passesFloor(f, floor)) ??
    completed.find((f) => passesFloor(f, floor)) ??
    todayFixtures.find((f) => f.state === 'live') ??
    scheduled[0] ??
    completed[0] ??
    candidates
      .filter((f) => f.state === 'scheduled')
      .sort((a, b) => a.day.localeCompare(b.day) || compareImportance(a, b))[0] ??
    null
  );
}

function selectUpcoming<T extends HomeRankingFixture>(
  candidates: Candidate<T>[],
  days: string[],
  heroId: number | undefined,
  floor: number,
): Candidate<T>[] {
  const available = candidates.filter(
    (f) => f.fixture.id !== heroId && f.state === 'scheduled' && passesFloor(f, floor),
  );
  const picked: Candidate<T>[] = [];
  const represented = new Set<number>();
  const adjusted = (f: Candidate<T>) =>
    f.score.raw - (represented.has(f.fixture.competitionId) ? DIVERSITY_COST : 0);
  for (const day of days) {
    const bucket = available.filter((f) => f.day === day);
    while (picked.length < 3 && bucket.length > 0) {
      bucket.sort(
        (a, b) =>
          b.score.priority - a.score.priority ||
          adjusted(b) - adjusted(a) ||
          compareImportance(a, b),
      );
      const next = bucket.shift()!;
      picked.push({ ...next, adjustedScore: adjusted(next) });
      represented.add(next.fixture.competitionId);
    }
  }
  return picked.sort((a, b) => a.kickoff - b.kickoff || compareImportance(a, b));
}

export function selectHomeFeatured<T extends HomeRankingFixture>(
  fixtures: readonly T[],
  options: {
    now: number;
    incumbentId?: number | null;
    contexts?: ReadonlyMap<number, HomeRankingContext>;
    frozenScores?: ReadonlyMap<number, HomeRankingScore>;
    minimumScores?: { hero: number; upcoming: number };
    /** Only for edition-scoped pools. Leave Upcoming inside its usual window. */
    allowSeasonFallback?: boolean;
  },
): HomeFeatureSelection<T> {
  const { now, incumbentId, contexts, frozenScores, minimumScores, allowSeasonFallback } = options;
  const today = toSiteDateKey(new Date(now));
  const yesterday = shiftDayKey(today, -1);
  const days = [today, shiftDayKey(today, 1), shiftDayKey(today, 2), shiftDayKey(today, 3)];
  const candidates: Candidate<T>[] = [];
  const unmapped = new Set<number>();
  let nextMatch: { fixture: T; kickoff: number } | null = null;
  let lastResult: { fixture: T; kickoff: number } | null = null;
  for (const fixture of latestHomeFixtures(fixtures)) {
    const kickoff = instant(fixture.kickoffAt);
    const state = candidateState(fixture, kickoff, now);
    if (!state) continue;
    const day = homeDayKey({ kickoffAt: new Date(kickoff) });
    if (state === 'live' ? day !== yesterday && day !== today : !days.includes(day)) {
      if (allowSeasonFallback && state === 'scheduled') {
        if (
          !nextMatch ||
          kickoff < nextMatch.kickoff ||
          (kickoff === nextMatch.kickoff && fixture.id < nextMatch.fixture.id)
        ) {
          nextMatch = { fixture, kickoff };
        }
      } else if (allowSeasonFallback && state === 'result') {
        if (
          !lastResult ||
          kickoff > lastResult.kickoff ||
          (kickoff === lastResult.kickoff && fixture.id < lastResult.fixture.id)
        ) {
          lastResult = { fixture, kickoff };
        }
      }
      continue;
    }
    const frozen = state !== 'scheduled' ? frozenScores?.get(fixture.id) : undefined;
    const score = frozen ?? scoreHomeFixture(fixture, contexts?.get(fixture.id));
    if (!score.competitionMapped) unmapped.add(fixture.competitionId);
    candidates.push({ fixture, kickoff, day, state, score, adjustedScore: score.raw });
  }
  candidates.sort(compareImportance);
  const publicShape = ({ fixture, score, adjustedScore }: Candidate<T>): RankedHomeFixture<T> => ({
    fixture,
    score,
    adjustedScore,
  });
  const headline = selectHero(candidates, today, incumbentId, minimumScores?.hero ?? HERO_FLOOR);
  let hero = headline ? publicShape(headline) : null;
  const fallback = (nextMatch ?? lastResult)?.fixture;
  if (!hero && fallback) {
    const score = scoreHomeFixture(fallback, contexts?.get(fallback.id));
    hero = { fixture: fallback, score, adjustedScore: score.raw };
  }
  return {
    hero,
    upcoming: selectUpcoming(
      candidates,
      days,
      hero?.fixture.id,
      minimumScores?.upcoming ?? UPCOMING_FLOOR,
    ).map(publicShape),
    unmappedCompetitionIds: [...unmapped].sort((a, b) => a - b),
  };
}
