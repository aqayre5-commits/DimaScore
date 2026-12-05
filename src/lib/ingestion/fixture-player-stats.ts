import { inArray, sql } from 'drizzle-orm';
import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import type { NormalizedFixturePlayer } from '@/lib/data/types';
import * as schema from '@/lib/db/schema';
import { cleanProviderName, coercePlayerId } from '@/lib/match/player-identity';
import { slugify } from './slug';

type ObservationStats = NormalizedFixturePlayer['players'][number]['statistics'][number];
type PlayerStat = typeof schema.fixturePlayerStats.$inferInsert & {
  stats: Partial<ObservationStats>;
};
type PlayerProfile = typeof schema.players.$inferInsert;
const MAX_POSTGRES_INTEGER = 2 ** 31 - 1;

export function normalizeFixturePlayerRating(value: string | null | undefined) {
  if (typeof value !== 'string' || !/^\d{1,2}(\.\d+)?$/.test(value.trim())) return null;
  const score = Number(value);
  const rounded = score.toFixed(1);
  return score <= 10 && Number(rounded) > 0 ? rounded : null;
}

function readPlayerStats(
  fixtureId: number,
  groups: NormalizedFixturePlayer[],
  permittedTeamIds?: readonly number[],
) {
  const byPlayer = new Map<number, { row: PlayerStat; name: string | null }>();
  for (const { team, players } of groups) {
    if (!team || !Number.isSafeInteger(team.id) || team.id <= 0) continue;
    if (permittedTeamIds && !permittedTeamIds.includes(team.id)) continue;
    for (const player of players ?? []) {
      const playerId = coercePlayerId(player.player?.id);
      if (playerId == null || !Number.isSafeInteger(playerId) || playerId <= 0) continue;
      const previous = byPlayer.get(playerId);
      if (previous && previous.row.teamId !== team.id) continue;
      const sample = player.statistics?.[0];
      const minutes = sample?.minutes;
      const reportedMinutes =
        typeof minutes === 'number' &&
        Number.isInteger(minutes) &&
        minutes >= 0 &&
        minutes <= MAX_POSTGRES_INTEGER
          ? minutes
          : null;
      const reportedPosition =
        typeof sample?.position === 'string' ? sample.position.trim().toUpperCase() : '';
      const rating = normalizeFixturePlayerRating(sample?.rating) ?? previous?.row.rating ?? null;
      const minutesPlayed = reportedMinutes ?? previous?.row.minutesPlayed ?? null;
      const position = reportedPosition || previous?.row.position || null;
      const captain = sample?.captain ?? previous?.row.captain ?? null;
      const name = cleanProviderName(player.player.name);
      const hasName = name && !/^(unknown( player)?|n\/a|null|[-–—]+)$/i.test(name);
      byPlayer.set(playerId, {
        name: hasName ? name : (previous?.name ?? null),
        row: {
          fixtureId,
          teamId: team.id,
          playerId,
          minutesPlayed,
          rating,
          captain,
          position,
          substitute: false,
          stats: {
            ...previous?.row.stats,
            ...sample,
            rating: rating ?? undefined,
            minutes: minutesPlayed ?? undefined,
            position: position ?? undefined,
            captain: captain ?? undefined,
          },
        },
      });
    }
  }
  return byPlayer;
}

/** Upsert only player details. A partial observation cannot erase saved rating fields. */
export async function writeFixturePlayerStats(
  db: NeonHttpDatabase<typeof schema>,
  fixtureId: number,
  players: NormalizedFixturePlayer[],
  permittedTeamIds?: readonly number[],
): Promise<number> {
  const byPlayer = readPlayerStats(fixtureId, players, permittedTeamIds);
  if (byPlayer.size === 0) return 0;

  const existing = await db
    .select({ id: schema.players.id })
    .from(schema.players)
    .where(inArray(schema.players.id, [...byPlayer.keys()]));
  const knownIds = new Set(existing.map(({ id }) => id));
  const profiles: PlayerProfile[] = [];
  for (const [id, { name }] of byPlayer) {
    if (permittedTeamIds && !knownIds.has(id) && name) {
      profiles.push({ id, name: { en: name }, slug: `${slugify(name) || 'player'}-${id}` });
      knownIds.add(id);
    }
  }
  if (profiles.length > 0) {
    await db
      .insert(schema.players)
      .values(profiles)
      .onConflictDoNothing({ target: schema.players.id });
  }
  const rows = [...byPlayer.values()]
    .map(({ row }) => row)
    .filter(({ playerId }) => knownIds.has(playerId));
  if (rows.length === 0) return 0;

  const stats = schema.fixturePlayerStats;
  await db
    .insert(stats)
    .values(rows)
    .onConflictDoUpdate({
      target: [stats.fixtureId, stats.playerId],
      set: {
        teamId: sql`excluded.team_id`,
        minutesPlayed: sql`coalesce(excluded.minutes_played, ${stats.minutesPlayed})`,
        rating: sql`coalesce(excluded.rating, ${stats.rating})`,
        captain: sql`coalesce(excluded.captain, ${stats.captain})`,
        position: sql`coalesce(excluded.position, ${stats.position})`,
        stats: sql`${stats.stats} || excluded.stats`,
      },
    });
  return rows.length;
}
