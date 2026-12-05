import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import {
  cupXIRounds,
  type CupXIRoundKey,
  type CupXIRoundOption,
} from '@/lib/competitions/competition-xi-rounds';
import { PREMIER_LEAGUE_ID } from '@/lib/competitions/premier-league-featured';
import { teamLabel } from '@/lib/i18n/localized-names';
import type { ResolvedKitPalette } from '@/lib/match/kit-colours';
import { coercePlayerId } from '@/lib/match/player-identity';
import { getPremierLeagueHomeKits } from '@/lib/match/premier-league-home-kits';
import { matchHref } from '@/lib/seo/match-slug';
import { isUnderage } from '@/lib/utils/age';
import type { FixtureWithTeams } from '../queries';
import * as schema from '../schema';
import { officialPlayerDisplayName } from './league';

type DB = NeonHttpDatabase<typeof schema>;
type Position = 'G' | 'D' | 'M' | 'F';

const POSITIONS: Position[] = ['G', 'D', 'M', 'F'];
const MATCHWEEK_FORMATIONS = [
  { label: '4-3-3', slots: { G: 1, D: 4, M: 3, F: 3 } },
  { label: '4-4-2', slots: { G: 1, D: 4, M: 4, F: 2 } },
  { label: '3-5-2', slots: { G: 1, D: 3, M: 5, F: 2 } },
] as const;
const TEAM_COUNT = 20;
const ROUND_COUNT = 38;
const MATCHES_PER_ROUND = 10;
const SEASON_RATING_COVERAGE = 0.9;
const SEASON_MINIMUM_MINUTES = 1710;
const MAX_REPORTED_MATCH_MINUTES = 120;

export interface MatchweekRatedPlayer {
  playerId: number;
  playerSlug: string;
  playerName: string;
  teamId: number;
  teamName: string;
  teamLogo: string | null;
  fixtureId: number;
  fixtureHref: string;
  shirtNumber: number | null;
  kit: ResolvedKitPalette | null;
  rating: number;
  minutesPlayed: number;
  position: Position;
}

export interface MatchweekEleven<Player = MatchweekRatedPlayer> {
  formation?: (typeof MATCHWEEK_FORMATIONS)[number]['label'];
  goalkeeper: Player;
  defenders: Player[];
  midfielders: Player[];
  forwards: Player[];
}

export interface PremierLeagueXIView {
  eleven: MatchweekEleven | null;
  ratingLeaders: Record<Position, MatchweekRatedPlayer[]>;
  ratedMatches: number;
  totalMatches: number;
}

export interface PremierLeagueMatchweek extends PremierLeagueXIView {
  roundNumber: number;
}

export interface LeagueXIPeriods {
  matchweeks: number[];
  seasonComplete: boolean;
}

export interface LeagueXIOverview {
  week: PremierLeagueMatchweek;
  periods: LeagueXIPeriods;
}

export interface CupXIOverview {
  selected: CupXIRoundKey;
  view: PremierLeagueXIView | null;
  rounds: CupXIRoundOption[];
}

type PlayedFixture = FixtureWithTeams & { homeScore: number; awayScore: number };

function hasResult(fixture: FixtureWithTeams): fixture is PlayedFixture {
  return fixture.statusCode === 'FT' && fixture.homeScore != null && fixture.awayScore != null;
}

function hasCupResult(fixture: FixtureWithTeams): fixture is PlayedFixture {
  return (
    ['FT', 'AET', 'PEN'].includes(fixture.statusCode) &&
    fixture.homeScore != null &&
    fixture.awayScore != null
  );
}

function isLeagueRound(round: number | null): round is number {
  return round != null && Number.isInteger(round) && round >= 1 && round <= ROUND_COUNT;
}

function completeSeasonFixtures(fixtures: FixtureWithTeams[]) {
  const completed = fixtures.filter(hasResult);
  const matchCount = ROUND_COUNT * MATCHES_PER_ROUND;
  if (completed.length !== matchCount) return null;
  const ids = new Set<number>();
  const teams = new Set<number>();
  const pairs = new Set<string>();
  for (const { id, homeTeamId, awayTeamId } of completed) {
    if (homeTeamId == null || awayTeamId == null || homeTeamId === awayTeamId) return null;
    ids.add(id);
    teams.add(homeTeamId);
    teams.add(awayTeamId);
    pairs.add(`${homeTeamId}:${awayTeamId}`);
  }
  return ids.size === matchCount && pairs.size === matchCount && teams.size === TEAM_COUNT
    ? completed
    : null;
}

export function getPremierLeagueXIPeriods(fixtures: FixtureWithTeams[]) {
  const rounds = new Set<number>();
  for (const fixture of fixtures) {
    if (hasResult(fixture) && isLeagueRound(fixture.roundNumber)) rounds.add(fixture.roundNumber);
  }
  return {
    matchweeks: [...rounds].sort((a, b) => b - a),
    seasonComplete: completeSeasonFixtures(fixtures) != null,
  };
}

function getRound(fixtures: FixtureWithTeams[], currentRound: number | null | undefined) {
  const finished = fixtures
    .filter(hasResult)
    .filter((fixture) => isLeagueRound(fixture.roundNumber));
  if (finished.some((fixture) => fixture.roundNumber === currentRound)) return currentRound;
  return finished.reduce<PlayedFixture | null>(
    (latest, fixture) => (!latest || fixture.kickoffAt > latest.kickoffAt ? fixture : latest),
    null,
  )?.roundNumber;
}

function fixtureTeam(fixture: FixtureWithTeams, teamId: number | null) {
  if (teamId == null) return null;
  if (teamId === fixture.homeTeamId) return fixture.homeTeam;
  if (teamId === fixture.awayTeamId) return fixture.awayTeam;
  return null;
}

function fixtureHref(locale: string, fixture: FixtureWithTeams) {
  return matchHref(locale, {
    id: fixture.id,
    homeSlug: fixture.homeTeam?.slug,
    awaySlug: fixture.awayTeam?.slug,
  });
}

function displayPlayerName(
  player: { first: string | null; last: string | null; names: Record<string, string> | null },
  locale: string,
) {
  const translated = locale === 'en' ? null : player.names?.[locale]?.trim();
  return (
    translated ||
    officialPlayerDisplayName({
      firstname: player.first,
      lastname: player.last,
      nameI18n: player.names,
      locale,
    })
  );
}

const { fixtures: ratingFixtures, fixturePlayerStats, players: ratedPlayers } = schema;

const ratingFields = {
  fixtureId: fixturePlayerStats.fixtureId,
  teamId: fixturePlayerStats.teamId,
  playerId: fixturePlayerStats.playerId,
  rating: fixturePlayerStats.rating,
  minutes: fixturePlayerStats.minutesPlayed,
  position: fixturePlayerStats.position,
  first: ratedPlayers.firstname,
  last: ratedPlayers.lastname,
  names: ratedPlayers.name,
};

function ratingScope(competitionId: number, seasonYear: number, fixtureIds: number[]) {
  return and(
    eq(ratingFixtures.competitionId, competitionId),
    eq(ratingFixtures.seasonYear, seasonYear),
    inArray(fixturePlayerStats.fixtureId, fixtureIds),
    isNotNull(fixturePlayerStats.rating),
  );
}

function fixtureRatingAvailability(
  db: DB,
  competitionId: number,
  seasonYear: number,
  fixtureIds: number[],
) {
  return db
    .select(ratingFields)
    .from(fixturePlayerStats)
    .innerJoin(ratingFixtures, eq(ratingFixtures.id, fixturePlayerStats.fixtureId))
    .innerJoin(ratedPlayers, eq(ratedPlayers.id, fixturePlayerStats.playerId))
    .where(ratingScope(competitionId, seasonYear, fixtureIds));
}

function fixtureRatings(db: DB, competitionId: number, seasonYear: number, fixtureIds: number[]) {
  return db
    .select({
      ...ratingFields,
      slug: ratedPlayers.slug,
      birthDate: ratedPlayers.birthDate,
    })
    .from(fixturePlayerStats)
    .innerJoin(ratingFixtures, eq(ratingFixtures.id, fixturePlayerStats.fixtureId))
    .innerJoin(ratedPlayers, eq(ratedPlayers.id, fixturePlayerStats.playerId))
    .where(ratingScope(competitionId, seasonYear, fixtureIds));
}

function fixtureLineups(db: DB, fixtureIds: number[]) {
  const { fixtureLineups } = schema;
  return db
    .select({
      fixtureId: fixtureLineups.fixtureId,
      teamId: fixtureLineups.teamId,
      starters: fixtureLineups.starters,
      substitutes: fixtureLineups.substitutes,
      colors: fixtureLineups.colors,
    })
    .from(fixtureLineups)
    .where(inArray(fixtureLineups.fixtureId, fixtureIds));
}

type RatingRow = Awaited<ReturnType<typeof fixtureRatings>>[number];
type LineupRow = Awaited<ReturnType<typeof fixtureLineups>>[number];
type RawLineupPlayer = { id?: unknown; number?: unknown };

function lineupShirtNumbers(row: LineupRow) {
  const entries = [row.starters, row.substitutes].flatMap((list) =>
    Array.isArray(list) ? list : [],
  );
  const numbers = new Map<number, number>();
  for (const entry of entries as (RawLineupPlayer | { player: RawLineupPlayer } | null)[]) {
    if (!entry || typeof entry !== 'object') continue;
    const player = 'player' in entry ? entry.player : entry;
    const id = coercePlayerId(player?.id);
    const number = coercePlayerId(player?.number);
    if (id != null && number != null && Number.isInteger(number) && number > 0) {
      numbers.set(id, number);
    }
  }
  return numbers;
}

function normalizedPosition(position: string | null) {
  const normalized = position?.trim().toUpperCase();
  return POSITIONS.find((candidate) => candidate === normalized) ?? null;
}

type RatedAppearance = Pick<
  MatchweekRatedPlayer,
  'playerId' | 'fixtureId' | 'position' | 'rating' | 'minutesPlayed'
>;

function compareRated(a: RatedAppearance, b: RatedAppearance) {
  return (
    b.rating - a.rating ||
    b.minutesPlayed - a.minutesPlayed ||
    a.playerId - b.playerId ||
    a.fixtureId - b.fixtureId
  );
}

type RatingEvidence = Omit<RatingRow, 'slug' | 'birthDate'>;

interface RatingObservation<Row extends RatingEvidence = RatingRow> {
  row: Row;
  fixture: PlayedFixture;
  rating: number;
}

function fixtureRatingCoverage<Row extends RatingEvidence>(
  rows: Row[],
  completed: PlayedFixture[],
) {
  const fixturesById = new Map(completed.map((fixture) => [fixture.id, fixture]));
  const ratedTeams = new Set<string>();
  const observations: RatingObservation<Row>[] = [];
  for (const row of rows) {
    const fixture = fixturesById.get(row.fixtureId);
    const rating = Number(row.rating);
    if (!fixture || !Number.isFinite(rating) || rating <= 0 || rating > 10) continue;
    if (row.teamId !== fixture.homeTeamId && row.teamId !== fixture.awayTeamId) continue;
    ratedTeams.add(`${row.fixtureId}:${row.teamId}`);
    observations.push({ row, fixture, rating });
  }
  const fullyRatedIds = new Set(
    completed
      .filter(
        ({ id, homeTeamId, awayTeamId }) =>
          ratedTeams.has(`${id}:${homeTeamId}`) && ratedTeams.has(`${id}:${awayTeamId}`),
      )
      .map(({ id }) => id),
  );
  return { observations, fullyRatedIds };
}

function indexLineups(lineups: LineupRow[]) {
  return new Map(
    lineups.map((row) => [
      `${row.fixtureId}:${row.teamId}`,
      { row, numbers: lineupShirtNumbers(row) },
    ]),
  );
}

function toRatedPlayer(
  { row, fixture, rating }: RatingObservation,
  position: Position,
  lineups: ReturnType<typeof indexLineups>,
  locale: string,
): MatchweekRatedPlayer {
  const team = fixtureTeam(fixture, row.teamId);
  const lineup = lineups.get(`${fixture.id}:${row.teamId}`);
  const palette = lineup?.row.colors?.[position === 'G' ? 'goalkeeper' : 'player'];
  const kit = palette?.source === 'api' || palette?.source === 'correction' ? palette : null;
  return {
    playerId: row.playerId,
    playerSlug: row.slug,
    playerName: displayPlayerName(row, locale),
    teamId: row.teamId,
    teamName: teamLabel(team, locale),
    teamLogo: team?.logoUrl ?? null,
    fixtureId: fixture.id,
    fixtureHref: fixtureHref(locale, fixture),
    shirtNumber: isUnderage(row.birthDate) ? null : (lineup?.numbers.get(row.playerId) ?? null),
    kit,
    rating,
    minutesPlayed: row.minutes ?? 0,
    position,
  };
}

function emptyPositions<Player>(): Record<Position, Player[]> {
  return { G: [], D: [], M: [], F: [] };
}

function selectXI<Player extends { playerId: number }>(positions: Record<Position, Player[]>) {
  const chosen = new Set<number>();
  const take = (position: Position, count: number) => {
    const selected = positions[position]
      .filter((player) => !chosen.has(player.playerId))
      .slice(0, count);
    for (const player of selected) chosen.add(player.playerId);
    return selected;
  };
  const [goalkeeper] = take('G', 1);
  const defenders = take('D', 4);
  const midfielders = take('M', 3);
  const forwards = take('F', 3);
  return goalkeeper && defenders.length === 4 && midfielders.length === 3 && forwards.length === 3
    ? { goalkeeper, defenders, midfielders, forwards }
    : null;
}

type PositionCounts = Readonly<Record<Position, number>>;

interface RatedSelection<Player extends RatedAppearance> {
  players: Player[];
  ratingTenths: number;
  minutes: number;
}

function scoreSelection<Player extends RatedAppearance>(players: Player[]): RatedSelection<Player> {
  return {
    players: players.sort(compareRated),
    ratingTenths: players.reduce((sum, player) => sum + Math.round(player.rating * 10), 0),
    minutes: players.reduce((sum, player) => sum + player.minutesPlayed, 0),
  };
}

function compareTotals(a: RatedSelection<RatedAppearance>, b: RatedSelection<RatedAppearance>) {
  return b.ratingTenths - a.ratingTenths || b.minutes - a.minutes;
}

function compareSelections(a: RatedSelection<RatedAppearance>, b: RatedSelection<RatedAppearance>) {
  const totals = compareTotals(a, b);
  if (totals) return totals;
  for (const [index, player] of a.players.entries()) {
    const order = compareRated(player, b.players[index]);
    if (order) return order;
  }
  return 0;
}

function bestForFormation<Player extends RatedAppearance>(
  slots: PositionCounts,
  fixed: Record<Position, Player[]>,
  flexible: Player[][],
) {
  type PartialSelection = RatedSelection<Player> & { used: PositionCounts };
  let partials = new Map<string, PartialSelection>([
    ['0:0:0:0', { ...scoreSelection<Player>([]), used: { G: 0, D: 0, M: 0, F: 0 } }],
  ]);

  // Visit each flexible player once. For each occupied-slot pattern, keep the best
  // partial selection, since its unfilled slots offer the same remaining choices.
  for (const appearances of flexible) {
    const next = new Map(partials);
    for (const partial of partials.values()) {
      for (const appearance of appearances) {
        const role = appearance.position;
        if (partial.used[role] === slots[role]) continue;
        const used = { ...partial.used, [role]: partial.used[role] + 1 };
        const key = POSITIONS.map((position) => used[position]).join(':');
        const candidate = { ...scoreSelection([...partial.players, appearance]), used };
        const previous = next.get(key);
        if (!previous || compareSelections(candidate, previous) < 0) next.set(key, candidate);
      }
    }
    partials = next;
  }

  let best: RatedSelection<Player> | null = null;
  for (const partial of partials.values()) {
    if (
      POSITIONS.some(
        (position) => fixed[position].length < slots[position] - partial.used[position],
      )
    ) {
      continue;
    }
    const fill = POSITIONS.flatMap((position) =>
      fixed[position].slice(0, slots[position] - partial.used[position]),
    );
    const candidate = scoreSelection([...partial.players, ...fill]);
    if (!best || compareSelections(candidate, best) < 0) best = candidate;
  }
  return best;
}

function selectMatchweekXI<Player extends RatedAppearance>(
  positions: Record<Position, Player[]>,
): MatchweekEleven<Player> | null {
  const byPlayer = new Map<number, Player[]>();
  for (const player of Object.values(positions).flat()) {
    const appearances = byPlayer.get(player.playerId);
    if (appearances) appearances.push(player);
    else byPlayer.set(player.playerId, [player]);
  }
  const fixed = emptyPositions<Player>();
  const flexible: Player[][] = [];
  for (const appearances of byPlayer.values()) {
    if (appearances.length === 1) fixed[appearances[0].position].push(appearances[0]);
    else flexible.push(appearances);
  }

  let best:
    | (RatedSelection<Player> & { formation: NonNullable<MatchweekEleven['formation']> })
    | null = null;
  for (const { label, slots } of MATCHWEEK_FORMATIONS) {
    const candidate = bestForFormation(slots, fixed, flexible);
    if (candidate && (!best || compareTotals(candidate, best) < 0)) {
      best = { ...candidate, formation: label };
    }
  }
  if (!best) return null;

  const selected = emptyPositions<Player>();
  for (const player of best.players) selected[player.position].push(player);
  return {
    formation: best.formation,
    goalkeeper: selected.G[0],
    defenders: selected.D,
    midfielders: selected.M,
    forwards: selected.F,
  };
}

function matchweekRatings(
  rows: RatingRow[],
  lineups: LineupRow[],
  completed: PlayedFixture[],
  locale: string,
) {
  const { observations, fullyRatedIds } = fixtureRatingCoverage(rows, completed);
  const lineupsByTeam = indexLineups(lineups);
  const ratedPlayers: MatchweekRatedPlayer[] = [];
  for (const observation of observations) {
    const position = normalizedPosition(observation.row.position);
    if ((observation.row.minutes ?? 0) < 60 || !position) continue;
    const player = toRatedPlayer(observation, position, lineupsByTeam, locale);
    if (player.playerName) ratedPlayers.push(player);
  }
  const positions = emptyPositions<MatchweekRatedPlayer>();
  for (const player of ratedPlayers.sort(compareRated)) {
    if (!positions[player.position].some((entry) => entry.playerId === player.playerId)) {
      positions[player.position].push(player);
    }
  }
  const best = (position: Position) =>
    positions[position].filter((player) => player.rating === positions[position][0]?.rating);

  return {
    ratedMatches: fullyRatedIds.size,
    eleven: selectMatchweekXI(positions),
    ratingLeaders: { G: best('G'), D: best('D'), M: best('M'), F: best('F') },
  };
}

interface SeasonCandidate {
  playerId: number;
  representative: RatingObservation;
  minutes: number;
  minutesByPosition: Record<Position, number>;
  weightedRatingTenths: number;
}

function compareSeasonAverage(a: SeasonCandidate, b: SeasonCandidate) {
  return b.weightedRatingTenths * a.minutes - a.weightedRatingTenths * b.minutes;
}

function seasonCandidates(
  observations: RatingObservation[],
  fullyRatedIds: Set<number>,
  locale: string,
  minimumMinutes: number,
) {
  const players = new Map<number, SeasonCandidate>();
  for (const observation of observations) {
    const { row, fixture, rating } = observation;
    const minutes = row.minutes ?? 0;
    const position = normalizedPosition(row.position);
    if (
      !Number.isInteger(minutes) ||
      minutes <= 0 ||
      minutes > MAX_REPORTED_MATCH_MINUTES ||
      !position ||
      !fullyRatedIds.has(fixture.id)
    ) {
      continue;
    }
    let player = players.get(row.playerId);
    if (!player) {
      player = {
        playerId: row.playerId,
        representative: observation,
        minutes: 0,
        minutesByPosition: { G: 0, D: 0, M: 0, F: 0 },
        weightedRatingTenths: 0,
      };
      players.set(row.playerId, player);
    }
    player.minutes += minutes;
    player.minutesByPosition[position] += minutes;
    // Ratings are stored to one decimal place. Keep the comparison exact before display rounding.
    player.weightedRatingTenths += Math.round(rating * 10) * minutes;
    const previous = player.representative.fixture;
    const fixtureOrder =
      fixture.kickoffAt.getTime() - previous.kickoffAt.getTime() || fixture.id - previous.id;
    if (fixtureOrder > 0) player.representative = observation;
  }

  const positions = emptyPositions<SeasonCandidate>();
  for (const player of players.values()) {
    if (player.minutes < minimumMinutes || !displayPlayerName(player.representative.row, locale))
      continue;
    const primary = POSITIONS.reduce((best, position) =>
      player.minutesByPosition[position] > player.minutesByPosition[best] ? position : best,
    );
    positions[primary].push(player);
  }
  for (const group of Object.values(positions)) {
    group.sort(
      (a, b) => compareSeasonAverage(a, b) || b.minutes - a.minutes || a.playerId - b.playerId,
    );
  }
  return positions;
}

async function getSeasonXI(
  db: DB,
  competitionId: number,
  seasonYear: number,
  completed: PlayedFixture[],
  locale: string,
  minimumMinutes = SEASON_MINIMUM_MINUTES,
): Promise<PremierLeagueXIView> {
  const rows = await fixtureRatings(
    db,
    competitionId,
    seasonYear,
    completed.map(({ id }) => id),
  );
  const { observations, fullyRatedIds } = fixtureRatingCoverage(rows, completed);
  const ratedMatches = fullyRatedIds.size;
  const totalMatches = completed.length;
  const unavailable = {
    totalMatches,
    ratedMatches,
    eleven: null,
    ratingLeaders: emptyPositions<MatchweekRatedPlayer>(),
  };
  if (ratedMatches < totalMatches * SEASON_RATING_COVERAGE) return unavailable;

  const positions = seasonCandidates(observations, fullyRatedIds, locale, minimumMinutes);
  const line = selectXI(positions);
  if (!line) return unavailable;
  const appearances = [line.goalkeeper, ...line.defenders, ...line.midfielders, ...line.forwards];
  const fixtureIds = [
    ...new Set(appearances.map(({ representative }) => representative.fixture.id)),
  ];
  const lineups = indexLineups(await fixtureLineups(db, fixtureIds));
  const resolve = (player: SeasonCandidate, position: Position): MatchweekRatedPlayer => {
    const matchPosition = normalizedPosition(player.representative.row.position) ?? position;
    return {
      ...toRatedPlayer(player.representative, matchPosition, lineups, locale),
      position,
      minutesPlayed: player.minutes,
      rating: player.weightedRatingTenths / (player.minutes * 10),
    };
  };

  return {
    ...unavailable,
    eleven: {
      goalkeeper: resolve(line.goalkeeper, 'G'),
      defenders: line.defenders.map((player) => resolve(player, 'D')),
      midfielders: line.midfielders.map((player) => resolve(player, 'M')),
      forwards: line.forwards.map((player) => resolve(player, 'F')),
    },
  };
}

async function applyHomeKitFallback(db: DB, seasonYear: number, view: PremierLeagueXIView) {
  const { eleven, ratingLeaders } = view;
  const pitchPlayers = eleven
    ? [eleven.goalkeeper, ...eleven.defenders, ...eleven.midfielders, ...eleven.forwards]
    : [];
  const players = new Set([...pitchPlayers, ...Object.values(ratingLeaders).flat()]);
  const missing = [...players].filter((player) => !player.kit);
  if (!missing.length) return view;

  const homeKits = await getPremierLeagueHomeKits(
    db,
    seasonYear,
    missing.map(({ teamId }) => teamId),
  );
  for (const player of missing) {
    player.kit = homeKits.get(player.teamId) ?? null;
  }
  return view;
}

export async function getPremierLeagueXI(
  db: DB,
  seasonYear: number,
  fixtures: FixtureWithTeams[],
  period: number | 'season',
  locale: string,
): Promise<PremierLeagueXIView | null> {
  if (period === 'season') {
    const completed = completeSeasonFixtures(fixtures);
    if (!completed) return null;
    return applyHomeKitFallback(
      db,
      seasonYear,
      await getSeasonXI(db, PREMIER_LEAGUE_ID, seasonYear, completed, locale),
    );
  }
  if (!isLeagueRound(period)) return null;
  const roundFixtures = fixtures.filter((fixture) => fixture.roundNumber === period);
  const completed = roundFixtures.filter(hasResult);
  if (completed.length === 0) return null;
  const fixtureIds = completed.map(({ id }) => id);
  const [ratings, lineups] = await Promise.all([
    fixtureRatings(db, PREMIER_LEAGUE_ID, seasonYear, fixtureIds),
    fixtureLineups(db, fixtureIds),
  ]);
  return applyHomeKitFallback(db, seasonYear, {
    totalMatches: roundFixtures.length,
    ...matchweekRatings(ratings, lineups, completed, locale),
  });
}

/** Use official fixture rounds and saved match details for this Premier League edition. */
export async function getPremierLeagueMatchweek(
  db: DB,
  seasonYear: number,
  fixtures: FixtureWithTeams[],
  currentRound: number | null | undefined,
  locale: string,
): Promise<PremierLeagueMatchweek | null> {
  const roundNumber = getRound(fixtures, currentRound);
  if (roundNumber == null) return null;

  const xi = await getPremierLeagueXI(db, seasonYear, fixtures, roundNumber, locale);
  return xi ? { roundNumber, ...xi } : null;
}

function numberedLeagueRound(fixture: FixtureWithTeams): number | null {
  const { roundNumber, round } = fixture;
  if (
    roundNumber == null ||
    !Number.isInteger(roundNumber) ||
    roundNumber < 1 ||
    roundNumber > 99
  ) {
    return null;
  }
  // Phase numbers such as "Promotion Play-offs - 1" can reuse a regular matchweek.
  return round == null ||
    /^(?:(?:Regular(?: Season)?|Matchweek|Matchday|Round)\s*[-–]?\s*)?\d+$/i.test(round.trim())
    ? roundNumber
    : null;
}

function completedDoubleRoundRobin(fixtures: FixtureWithTeams[]) {
  const completed = fixtures.filter(hasResult);
  if (!completed.length || completed.length !== fixtures.length) return null;
  const teams = new Set<number>();
  const pairs = new Set<string>();
  const matchIds = new Set<number>();
  for (const { id, homeTeamId, awayTeamId } of completed) {
    if (homeTeamId == null || awayTeamId == null || homeTeamId === awayTeamId) return null;
    teams.add(homeTeamId);
    teams.add(awayTeamId);
    pairs.add(`${homeTeamId}:${awayTeamId}`);
    matchIds.add(id);
  }
  return teams.size > 1 &&
    completed.length === teams.size * (teams.size - 1) &&
    pairs.size === completed.length &&
    matchIds.size === completed.length
    ? { completed, minimumMinutes: (teams.size - 1) * 90 }
    : null;
}

function hasMatchweekRatingCoverage(
  competitionId: number,
  ratedMatches: number,
  completedMatches: number,
  scheduledMatches: number,
) {
  if (competitionId === PREMIER_LEAGUE_ID) return ratedMatches > 0;
  const minimum = scheduledMatches === 1 ? 1 : 2;
  return ratedMatches >= Math.max(minimum, Math.ceil(completedMatches / 2));
}

function hasMatchweekXI(
  competitionId: number,
  rows: RatingEvidence[],
  matches: FixtureWithTeams[],
  locale: string,
  cupRound = false,
) {
  const completed = matches.filter(cupRound ? hasCupResult : hasResult);
  const { observations, fullyRatedIds } = fixtureRatingCoverage(rows, completed);
  const hasCoverage = cupRound
    ? fullyRatedIds.size >= Math.min(2, completed.length)
    : hasMatchweekRatingCoverage(
        competitionId,
        fullyRatedIds.size,
        completed.length,
        matches.length,
      );
  if (!hasCoverage) {
    return false;
  }
  const positions = emptyPositions<RatedAppearance>();
  for (const { row, rating, fixture } of observations) {
    if (cupRound && !fullyRatedIds.has(fixture.id)) continue;
    const position = normalizedPosition(row.position);
    const minutesPlayed = row.minutes ?? 0;
    if (!position || minutesPlayed < 60 || !displayPlayerName(row, locale)) continue;
    positions[position].push({
      playerId: row.playerId,
      fixtureId: fixture.id,
      rating,
      position,
      minutesPlayed,
    });
  }
  for (const position of POSITIONS) {
    const seen = new Set<number>();
    positions[position] = positions[position].sort(compareRated).filter(({ playerId }) => {
      if (seen.has(playerId)) return false;
      seen.add(playerId);
      return true;
    });
  }
  return selectMatchweekXI(positions) != null;
}

export async function getLeagueXI(
  db: DB,
  competitionId: number,
  seasonYear: number,
  fixtures: FixtureWithTeams[],
  period: number | 'season',
  locale: string,
): Promise<PremierLeagueXIView | null> {
  const published = fixtures.filter((fixture) => numberedLeagueRound(fixture) != null);
  if (period === 'season') {
    const season =
      competitionId === PREMIER_LEAGUE_ID
        ? { completed: completeSeasonFixtures(published), minimumMinutes: SEASON_MINIMUM_MINUTES }
        : completedDoubleRoundRobin(fixtures);
    if (!season?.completed) return null;
    const view = await getSeasonXI(
      db,
      competitionId,
      seasonYear,
      season.completed,
      locale,
      season.minimumMinutes,
    );
    if (!view.eleven) return null;
    return competitionId === PREMIER_LEAGUE_ID ? applyHomeKitFallback(db, seasonYear, view) : view;
  }

  const roundFixtures = published.filter((fixture) => numberedLeagueRound(fixture) === period);
  const completed = roundFixtures.filter(hasResult);
  if (!completed.length) return null;
  const fixtureIds = completed.map(({ id }) => id);
  const [ratings, lineups] = await Promise.all([
    fixtureRatings(db, competitionId, seasonYear, fixtureIds),
    fixtureLineups(db, fixtureIds),
  ]);
  const result = matchweekRatings(ratings, lineups, completed, locale);
  if (
    !result.eleven ||
    !hasMatchweekRatingCoverage(
      competitionId,
      result.ratedMatches,
      completed.length,
      roundFixtures.length,
    )
  )
    return null;
  const view = { totalMatches: roundFixtures.length, ...result };
  return competitionId === PREMIER_LEAGUE_ID ? applyHomeKitFallback(db, seasonYear, view) : view;
}

export async function getLeagueXIOverview(
  db: DB,
  competitionId: number,
  seasonYear: number,
  fixtures: FixtureWithTeams[],
  currentRound: number | null | undefined,
  locale: string,
): Promise<LeagueXIOverview | null> {
  const completed = fixtures
    .filter(hasResult)
    .filter((fixture) => numberedLeagueRound(fixture) != null);
  if (!completed.length) return null;

  const rows = await fixtureRatingAvailability(
    db,
    competitionId,
    seasonYear,
    completed.map(({ id }) => id),
  );
  if (!rows.length) return null;

  const fixturesByRound = new Map<number, FixtureWithTeams[]>();
  const rowsByRound = new Map<number, RatingEvidence[]>();
  const rounds = new Map<number, number>();
  for (const fixture of fixtures) {
    const round = numberedLeagueRound(fixture);
    if (round == null) continue;
    const group = fixturesByRound.get(round) ?? [];
    group.push(fixture);
    fixturesByRound.set(round, group);
    rounds.set(fixture.id, round);
  }
  for (const row of rows) {
    const round = rounds.get(row.fixtureId);
    if (round == null) continue;
    const group = rowsByRound.get(round) ?? [];
    group.push(row);
    rowsByRound.set(round, group);
  }
  const matchweeks = [...fixturesByRound]
    .filter(([round, matches]) =>
      hasMatchweekXI(competitionId, rowsByRound.get(round) ?? [], matches, locale),
    )
    .map(([round]) => round)
    .sort((a, b) => b - a);
  const mostlyPlayedWeek = matchweeks.find((round) => {
    const matches = fixturesByRound.get(round) ?? [];
    return matches.filter(hasResult).length >= Math.ceil(matches.length / 2);
  });
  const preferred =
    competitionId === PREMIER_LEAGUE_ID
      ? getRound(
          completed.filter((fixture) => matchweeks.includes(fixture.roundNumber ?? 0)),
          currentRound,
        )
      : // A small set of rearranged matches can make the provider report a different round.
        (mostlyPlayedWeek ?? matchweeks[0]);
  if (preferred == null) return null;

  const week = await getLeagueXI(db, competitionId, seasonYear, fixtures, preferred, locale);
  if (!week) return null;

  const seasonFixtures =
    competitionId === PREMIER_LEAGUE_ID
      ? completeSeasonFixtures(fixtures)
      : completedDoubleRoundRobin(fixtures)?.completed;
  const seasonComplete =
    seasonFixtures != null &&
    fixtureRatingCoverage(rows, seasonFixtures).fullyRatedIds.size >=
      seasonFixtures.length * SEASON_RATING_COVERAGE;

  return {
    week: { roundNumber: preferred, ...week },
    periods: { matchweeks, seasonComplete },
  };
}

async function getRatedCupXI(
  db: DB,
  competitionId: number,
  seasonYear: number,
  fixtures: FixtureWithTeams[],
  locale: string,
): Promise<PremierLeagueXIView | null> {
  const completed = fixtures.filter(hasCupResult);
  if (!completed.length) return null;
  const fixtureIds = completed.map(({ id }) => id);
  const [ratings, lineups] = await Promise.all([
    fixtureRatings(db, competitionId, seasonYear, fixtureIds),
    fixtureLineups(db, fixtureIds),
  ]);
  const { fullyRatedIds } = fixtureRatingCoverage(ratings, completed);
  if (fullyRatedIds.size < Math.min(2, completed.length)) return null;
  const result = matchweekRatings(
    ratings.filter(({ fixtureId }) => fullyRatedIds.has(fixtureId)),
    lineups,
    completed,
    locale,
  );
  return result.eleven ? { ...result, totalMatches: fixtures.length } : null;
}

export async function getCupXI(
  db: DB,
  competitionId: number,
  seasonYear: number,
  fixtures: FixtureWithTeams[],
  period: CupXIRoundKey,
  locale: string,
): Promise<PremierLeagueXIView | null> {
  const round = cupXIRounds(competitionId, seasonYear, fixtures).find(({ key }) => key === period);
  return round ? getRatedCupXI(db, competitionId, seasonYear, round.fixtures, locale) : null;
}

export async function getCupXIOverview(
  db: DB,
  competitionId: number,
  seasonYear: number,
  fixtures: FixtureWithTeams[],
  locale: string,
): Promise<CupXIOverview | null> {
  const rounds = cupXIRounds(competitionId, seasonYear, fixtures).filter((round) =>
    round.fixtures.some(hasCupResult),
  );
  if (!rounds.length) return null;
  const completed = rounds.flatMap((round) => round.fixtures.filter(hasCupResult));
  const rows = await fixtureRatingAvailability(
    db,
    competitionId,
    seasonYear,
    completed.map(({ id }) => id),
  );
  const rowsByFixture = Map.groupBy(rows, ({ fixtureId }) => fixtureId);
  const available = rounds.find((round) =>
    hasMatchweekXI(
      competitionId,
      round.fixtures.flatMap(({ id }) => rowsByFixture.get(id) ?? []),
      round.fixtures,
      locale,
      true,
    ),
  );
  return {
    selected: (available ?? rounds[0]).key,
    view: available
      ? await getRatedCupXI(db, competitionId, seasonYear, available.fixtures, locale)
      : null,
    rounds: rounds.map(({ key, label, matchday }) => ({ key, label, matchday })),
  };
}
