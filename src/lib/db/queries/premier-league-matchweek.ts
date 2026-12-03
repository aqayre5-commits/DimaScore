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

type PlayedFixture = FixtureWithTeams & { homeScore: number; awayScore: number };

function hasResult(fixture: FixtureWithTeams): fixture is PlayedFixture {
  return fixture.statusCode === 'FT' && fixture.homeScore != null && fixture.awayScore != null;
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

function roundRatings(db: DB, seasonYear: number, fixtureIds: number[]) {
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

function roundLineups(db: DB, fixtureIds: number[]) {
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

type LineupRow = Awaited<ReturnType<typeof roundLineups>>[number];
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

function isPosition(position: string | null): position is Position {
  return position === 'G' || position === 'D' || position === 'M' || position === 'F';
}

function compareRated(a: MatchweekRatedPlayer, b: MatchweekRatedPlayer) {
  return (
    b.rating - a.rating ||
    b.minutesPlayed - a.minutesPlayed ||
    a.playerId - b.playerId ||
    a.fixtureId - b.fixtureId
  );
}

function recapRatings(
  rows: Awaited<ReturnType<typeof roundRatings>>,
  lineups: LineupRow[],
  completed: PlayedFixture[],
  locale: string,
) {
  const fixturesById = new Map(completed.map((fixture) => [fixture.id, fixture]));
  const lineupsByTeam = new Map(
    lineups.map((row) => [
      `${row.fixtureId}:${row.teamId}`,
      { row, numbers: lineupShirtNumbers(row) },
    ]),
  );
  const ratedTeams = new Set<string>();
  const ratedPlayers: MatchweekRatedPlayer[] = [];

  for (const row of rows) {
    const fixture = fixturesById.get(row.fixtureId);
    const rating = Number(row.rating);
    if (!fixture || !Number.isFinite(rating) || rating <= 0 || rating > 10) continue;
    if (row.teamId !== fixture.homeTeamId && row.teamId !== fixture.awayTeamId) continue;
    const teamKey = `${row.fixtureId}:${row.teamId}`;
    ratedTeams.add(teamKey);
    const position = row.position?.trim().toUpperCase() ?? null;
    if ((row.minutes ?? 0) < 60 || !isPosition(position)) continue;
    const playerName = displayPlayerName(row, locale);
    if (!playerName) continue;

    const team = fixtureTeam(fixture, row.teamId);
    const lineup = lineupsByTeam.get(teamKey);
    const underage = isUnderage(row.birthDate);
    ratedPlayers.push({
      playerId: row.playerId,
      playerSlug: row.slug,
      playerName,
      teamId: row.teamId,
      teamName: teamLabel(team, locale),
      teamLogo: team?.logoUrl ?? null,
      fixtureId: fixture.id,
      fixtureHref: fixtureHref(locale, fixture),
      shirtNumber: underage ? null : (lineup?.numbers.get(row.playerId) ?? null),
      kit: lineup?.row.colors?.[position === 'G' ? 'goalkeeper' : 'player'] ?? null,
      rating,
      minutesPlayed: row.minutes ?? 0,
      position,
    });
  }

  const ratedMatches = completed.filter(
    (fixture) =>
      ratedTeams.has(`${fixture.id}:${fixture.homeTeamId}`) &&
      ratedTeams.has(`${fixture.id}:${fixture.awayTeamId}`),
  ).length;
  const positions: Record<Position, MatchweekRatedPlayer[]> = { G: [], D: [], M: [], F: [] };
  for (const player of ratedPlayers.sort(compareRated)) {
    if (!positions[player.position].some((entry) => entry.playerId === player.playerId)) {
      positions[player.position].push(player);
    }
  }
  const best = (position: Position) =>
    positions[position].filter((player) => player.rating === positions[position][0]?.rating);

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
  const eleven =
    goalkeeper && defenders.length === 4 && midfielders.length === 3 && forwards.length === 3
      ? { goalkeeper, defenders, midfielders, forwards }
      : null;

  return {
    ratedMatches,
    eleven,
    ratingLeaders: { G: best('G'), D: best('D'), M: best('M'), F: best('F') },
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
    roundRatings(db, seasonYear, fixtureIds),
    roundLineups(db, fixtureIds),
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
