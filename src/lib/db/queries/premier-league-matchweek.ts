import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { alias } from 'drizzle-orm/pg-core';
import { PREMIER_LEAGUE_ID } from '@/lib/competitions/premier-league-featured';
import { teamLabel } from '@/lib/i18n/localized-names';
import type { ResolvedKitPalette } from '@/lib/match/kit-colours';
import { eventKind, isGoalKind, isShootout } from '@/lib/match/match-view';
import { coercePlayerId, normPlayerName } from '@/lib/match/player-identity';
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

interface Person {
  playerId: number | null;
  playerSlug: string | null;
  playerName: string;
  teamId: number | null;
  teamName: string;
  teamLogo: string | null;
}

export interface MatchweekLeader extends Person {
  total: number;
}

export interface MatchweekDismissal extends Person {
  kind: 'redCard' | 'secondYellow';
  minute: number | null;
  extraMinute: number | null;
  fixtureId: number;
  fixtureHref: string;
}

export interface MatchweekRatedPlayer extends Person {
  playerId: number;
  playerSlug: string;
  teamId: number;
  fixtureId: number;
  fixtureHref: string;
  shirtNumber: number | null;
  kit: ResolvedKitPalette | null;
  rating: number;
  minutesPlayed: number;
  position: Position;
}

export interface MatchweekEleven {
  formation?: (typeof MATCHWEEK_FORMATIONS)[number]['label'];
  goalkeeper: MatchweekRatedPlayer;
  defenders: MatchweekRatedPlayer[];
  midfielders: MatchweekRatedPlayer[];
  forwards: MatchweekRatedPlayer[];
}

export interface PremierLeagueMatchweek {
  roundNumber: number;
  completedMatches: number;
  totalMatches: number;
  totalGoals: number;
  totalAssists: number | null;
  totalDismissals: number | null;
  eventsMatches: number;
  ratedMatches: number;
  highestScoringMatch: FixtureWithTeams | null;
  topScorers: MatchweekLeader[];
  topAssisters: MatchweekLeader[];
  dismissals: MatchweekDismissal[];
  eleven: MatchweekEleven | null;
  ratingLeaders: Record<Position, MatchweekRatedPlayer[]>;
}

export type PremierLeagueXIView = Pick<
  PremierLeagueMatchweek,
  'eleven' | 'ratingLeaders' | 'ratedMatches' | 'totalMatches'
>;

type PlayedFixture = FixtureWithTeams & { homeScore: number; awayScore: number };

function hasResult(fixture: FixtureWithTeams): fixture is PlayedFixture {
  return fixture.statusCode === 'FT' && fixture.homeScore != null && fixture.awayScore != null;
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

const goalsIn = (fixture: PlayedFixture) => fixture.homeScore + fixture.awayScore;

function getRound(fixtures: FixtureWithTeams[], currentRound: number | null | undefined) {
  const finished = fixtures.filter(hasResult).filter((fixture) => (fixture.roundNumber ?? 0) > 0);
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
  fallback: string | null = null,
) {
  const translated = locale === 'en' ? null : player.names?.[locale]?.trim();
  return (
    translated ||
    officialPlayerDisplayName({
      firstname: player.first,
      lastname: player.last,
      nameI18n: player.names,
      locale,
      fallback,
    })
  );
}

function personKey(person: Person) {
  return person.playerId == null
    ? `${person.teamId}:${normPlayerName(person.playerName)}`
    : String(person.playerId);
}

function addLeader(totals: Map<string, MatchweekLeader>, person: Person) {
  const key = personKey(person);
  const existing = totals.get(key);
  totals.set(key, { ...person, total: (existing?.total ?? 0) + 1 });
}

function rankLeaders(totals: Map<string, MatchweekLeader>, locale: string) {
  return [...totals.values()]
    .sort(
      (a, b) =>
        b.total - a.total ||
        a.playerName.localeCompare(b.playerName, locale) ||
        (a.teamId ?? 0) - (b.teamId ?? 0) ||
        (a.playerId ?? 0) - (b.playerId ?? 0),
    )
    .slice(0, 3);
}

function roundEvents(db: DB, seasonYear: number, fixtureIds: number[]) {
  const { fixtures, fixtureEvents, players } = schema;
  const scorer = alias(players, 'scoring_player');
  const assister = alias(players, 'assisting_player');
  return db
    .select({
      fixtureId: fixtures.id,
      scoreRevision: fixtures.scoreRevision,
      eventsRevision: fixtures.eventsRevision,
      eventsObservedAt: fixtures.eventsObservedAt,
      event: {
        id: fixtureEvents.id,
        teamId: fixtureEvents.teamId,
        minute: fixtureEvents.minute,
        extraMinute: fixtureEvents.extraMinute,
        type: fixtureEvents.type,
        detail: fixtureEvents.detail,
        comments: fixtureEvents.comments,
      },
      scorer: {
        id: fixtureEvents.playerId,
        slug: scorer.slug,
        first: scorer.firstname,
        last: scorer.lastname,
        names: scorer.name,
        fallback: fixtureEvents.playerName,
      },
      assister: {
        id: fixtureEvents.assistPlayerId,
        slug: assister.slug,
        first: assister.firstname,
        last: assister.lastname,
        names: assister.name,
        fallback: fixtureEvents.assistName,
      },
    })
    .from(fixtures)
    .leftJoin(fixtureEvents, eq(fixtures.id, fixtureEvents.fixtureId))
    .leftJoin(scorer, eq(fixtureEvents.playerId, scorer.id))
    .leftJoin(assister, eq(fixtureEvents.assistPlayerId, assister.id))
    .where(
      and(
        eq(fixtures.competitionId, PREMIER_LEAGUE_ID),
        eq(fixtures.seasonYear, seasonYear),
        inArray(fixtures.id, fixtureIds),
      ),
    );
}

type EventRow = Awaited<ReturnType<typeof roundEvents>>[number];
type ObservedEvent = NonNullable<EventRow['event']>;

function toPerson(
  player: EventRow['scorer'],
  locale: string,
  fixture: PlayedFixture,
  teamId: number | null,
): Person {
  const team = fixtureTeam(fixture, teamId);
  return {
    playerId: player?.id ?? null,
    playerSlug: player?.slug ?? null,
    playerName: player ? displayPlayerName(player, locale, player.fallback) : '',
    teamId,
    teamName: teamLabel(team, locale),
    teamLogo: team?.logoUrl ?? null,
  };
}

function recapEvents(rows: EventRow[], completed: PlayedFixture[], locale: string) {
  const byFixture = new Map<number, EventRow[]>();
  for (const row of rows) {
    const group = byFixture.get(row.fixtureId);
    if (group) group.push(row);
    else byFixture.set(row.fixtureId, [row]);
  }

  const topScorers = new Map<string, MatchweekLeader>();
  const topAssisters = new Map<string, MatchweekLeader>();
  const dismissals: MatchweekDismissal[] = [];
  let eventsMatches = 0;
  let totalAssists = 0;

  for (const fixture of completed) {
    const source = byFixture.get(fixture.id);
    const observation = source?.[0];
    if (!source || !observation) continue;
    if (
      observation.eventsRevision !== observation.scoreRevision ||
      (fixture.scoreRevision != null && observation.scoreRevision !== fixture.scoreRevision)
    )
      continue;

    const dedup = new Map<string, { row: EventRow; event: ObservedEvent }>();
    for (const row of source) {
      const event = row.event;
      if (!event || isShootout(event)) continue;
      const player = row.scorer?.id ?? normPlayerName(row.scorer?.fallback ?? '');
      const assist = row.assister?.id ?? normPlayerName(row.assister?.fallback);
      const key = JSON.stringify([
        event.teamId,
        event.minute,
        event.extraMinute,
        player,
        assist,
        event.type,
        event.detail,
        event.comments,
      ]);
      dedup.set(key, { row, event });
    }
    if (!observation.eventsObservedAt && !dedup.size) continue;
    const events = [...dedup.values()];
    const goals = events.filter(({ event }) => isGoalKind(eventKind(event)));
    if (
      goals.some(({ event }) => event.teamId == null) ||
      goals.length !== goalsIn(fixture) ||
      goals.filter(({ event }) => event.teamId === fixture.homeTeamId).length !==
        fixture.homeScore ||
      goals.filter(({ event }) => event.teamId === fixture.awayTeamId).length !== fixture.awayScore
    )
      continue;

    eventsMatches++;
    for (const { row, event } of goals) {
      if (eventKind(event) === 'ownGoal') continue;
      const scorer = toPerson(row.scorer, locale, fixture, event.teamId);
      const assister = toPerson(row.assister, locale, fixture, event.teamId);
      if (scorer.playerName) addLeader(topScorers, scorer);
      if (assister.playerName || assister.playerId != null) {
        totalAssists++;
        if (assister.playerName) addLeader(topAssisters, assister);
      }
    }

    const sentOff = new Map<string, MatchweekDismissal>();
    for (const { row, event } of events) {
      const eventType = eventKind(event);
      if (eventType !== 'redCard' && eventType !== 'secondYellow') continue;
      const player = toPerson(row.scorer, locale, fixture, event.teamId);
      const kind =
        eventType === 'secondYellow' || /yellow[\s-]+red/i.test(event.detail ?? '')
          ? 'secondYellow'
          : 'redCard';
      const key =
        player.playerName || player.playerId != null
          ? `${event.teamId}:${personKey(player)}`
          : `${event.teamId}:${event.minute}:${event.extraMinute}`;
      const previous = sentOff.get(key);
      if (!previous || kind === 'secondYellow')
        sentOff.set(key, {
          ...player,
          kind,
          minute: event.minute,
          extraMinute: event.extraMinute,
          fixtureId: fixture.id,
          fixtureHref: fixtureHref(locale, fixture),
        });
    }
    dismissals.push(
      ...[...sentOff.values()].sort(
        (a, b) =>
          (a.minute ?? Number.MAX_SAFE_INTEGER) - (b.minute ?? Number.MAX_SAFE_INTEGER) ||
          (a.extraMinute ?? 0) - (b.extraMinute ?? 0),
      ),
    );
  }

  return {
    eventsMatches,
    totalAssists: eventsMatches > 0 ? totalAssists : null,
    totalDismissals: eventsMatches > 0 ? dismissals.length : null,
    topScorers: rankLeaders(topScorers, locale),
    topAssisters: rankLeaders(topAssisters, locale),
    dismissals,
  };
}

function fixtureRatings(db: DB, seasonYear: number, fixtureIds: number[]) {
  const { fixtures, fixturePlayerStats, players } = schema;
  return db
    .select({
      fixtureId: fixturePlayerStats.fixtureId,
      teamId: fixturePlayerStats.teamId,
      playerId: fixturePlayerStats.playerId,
      rating: fixturePlayerStats.rating,
      minutes: fixturePlayerStats.minutesPlayed,
      position: fixturePlayerStats.position,
      slug: players.slug,
      first: players.firstname,
      last: players.lastname,
      names: players.name,
      birthDate: players.birthDate,
    })
    .from(fixturePlayerStats)
    .innerJoin(fixtures, eq(fixtures.id, fixturePlayerStats.fixtureId))
    .innerJoin(players, eq(players.id, fixturePlayerStats.playerId))
    .where(
      and(
        eq(fixtures.competitionId, PREMIER_LEAGUE_ID),
        eq(fixtures.seasonYear, seasonYear),
        inArray(fixturePlayerStats.fixtureId, fixtureIds),
        isNotNull(fixturePlayerStats.rating),
      ),
    );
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

function compareRated(a: MatchweekRatedPlayer, b: MatchweekRatedPlayer) {
  return (
    b.rating - a.rating ||
    b.minutesPlayed - a.minutesPlayed ||
    a.playerId - b.playerId ||
    a.fixtureId - b.fixtureId
  );
}

interface RatingObservation {
  row: RatingRow;
  fixture: PlayedFixture;
  rating: number;
}

function fixtureRatingCoverage(rows: RatingRow[], completed: PlayedFixture[]) {
  const fixturesById = new Map(completed.map((fixture) => [fixture.id, fixture]));
  const ratedTeams = new Set<string>();
  const observations: RatingObservation[] = [];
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
    kit: lineup?.row.colors?.[position === 'G' ? 'goalkeeper' : 'player'] ?? null,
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

interface RatedSelection {
  players: MatchweekRatedPlayer[];
  ratingTenths: number;
  minutes: number;
}

function scoreSelection(players: MatchweekRatedPlayer[]): RatedSelection {
  return {
    players: players.sort(compareRated),
    ratingTenths: players.reduce((sum, player) => sum + Math.round(player.rating * 10), 0),
    minutes: players.reduce((sum, player) => sum + player.minutesPlayed, 0),
  };
}

function compareTotals(a: RatedSelection, b: RatedSelection) {
  return b.ratingTenths - a.ratingTenths || b.minutes - a.minutes;
}

function compareSelections(a: RatedSelection, b: RatedSelection) {
  const totals = compareTotals(a, b);
  if (totals) return totals;
  for (const [index, player] of a.players.entries()) {
    const order = compareRated(player, b.players[index]);
    if (order) return order;
  }
  return 0;
}

function bestForFormation(
  slots: PositionCounts,
  fixed: Record<Position, MatchweekRatedPlayer[]>,
  flexible: MatchweekRatedPlayer[][],
) {
  type PartialSelection = RatedSelection & { used: PositionCounts };
  let partials = new Map<string, PartialSelection>([
    ['0:0:0:0', { ...scoreSelection([]), used: { G: 0, D: 0, M: 0, F: 0 } }],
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

  let best: RatedSelection | null = null;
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

function selectMatchweekXI(
  positions: Record<Position, MatchweekRatedPlayer[]>,
): MatchweekEleven | null {
  const byPlayer = new Map<number, MatchweekRatedPlayer[]>();
  for (const player of Object.values(positions).flat()) {
    const appearances = byPlayer.get(player.playerId);
    if (appearances) appearances.push(player);
    else byPlayer.set(player.playerId, [player]);
  }
  const fixed = emptyPositions<MatchweekRatedPlayer>();
  const flexible: MatchweekRatedPlayer[][] = [];
  for (const appearances of byPlayer.values()) {
    if (appearances.length === 1) fixed[appearances[0].position].push(appearances[0]);
    else flexible.push(appearances);
  }

  let best: (RatedSelection & { formation: NonNullable<MatchweekEleven['formation']> }) | null =
    null;
  for (const { label, slots } of MATCHWEEK_FORMATIONS) {
    const candidate = bestForFormation(slots, fixed, flexible);
    if (candidate && (!best || compareTotals(candidate, best) < 0)) {
      best = { ...candidate, formation: label };
    }
  }
  if (!best) return null;

  const selected = emptyPositions<MatchweekRatedPlayer>();
  for (const player of best.players) selected[player.position].push(player);
  return {
    formation: best.formation,
    goalkeeper: selected.G[0],
    defenders: selected.D,
    midfielders: selected.M,
    forwards: selected.F,
  };
}

function recapRatings(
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
    if (
      player.minutes < SEASON_MINIMUM_MINUTES ||
      !displayPlayerName(player.representative.row, locale)
    )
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
  seasonYear: number,
  completed: PlayedFixture[],
  locale: string,
): Promise<PremierLeagueXIView> {
  const rows = await fixtureRatings(
    db,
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

  const positions = seasonCandidates(observations, fullyRatedIds, locale);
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

export async function getPremierLeagueXI(
  db: DB,
  seasonYear: number,
  fixtures: FixtureWithTeams[],
  period: number | 'season',
  locale: string,
): Promise<PremierLeagueXIView | null> {
  if (period === 'season') {
    const completed = completeSeasonFixtures(fixtures);
    return completed ? getSeasonXI(db, seasonYear, completed, locale) : null;
  }
  if (!isLeagueRound(period)) return null;
  const roundFixtures = fixtures.filter((fixture) => fixture.roundNumber === period);
  const completed = roundFixtures.filter(hasResult);
  if (completed.length === 0) return null;
  const fixtureIds = completed.map(({ id }) => id);
  const [ratings, lineups] = await Promise.all([
    fixtureRatings(db, seasonYear, fixtureIds),
    fixtureLineups(db, fixtureIds),
  ]);
  return {
    totalMatches: roundFixtures.length,
    ...recapRatings(ratings, lineups, completed, locale),
  };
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

  const roundFixtures = fixtures.filter((fixture) => fixture.roundNumber === roundNumber);
  const completed = roundFixtures
    .filter(hasResult)
    .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime() || a.id - b.id);
  const fixtureIds = completed.map(({ id }) => id);
  const [events, ratings, lineups] = await Promise.all([
    roundEvents(db, seasonYear, fixtureIds),
    fixtureRatings(db, seasonYear, fixtureIds),
    fixtureLineups(db, fixtureIds),
  ]);

  return {
    roundNumber,
    completedMatches: completed.length,
    totalMatches: roundFixtures.length,
    totalGoals: completed.reduce((total, fixture) => total + goalsIn(fixture), 0),
    highestScoringMatch: completed.reduce<PlayedFixture | null>(
      (highest, fixture) => (!highest || goalsIn(fixture) > goalsIn(highest) ? fixture : highest),
      null,
    ),
    ...recapEvents(events, completed, locale),
    ...recapRatings(ratings, lineups, completed, locale),
  };
}
