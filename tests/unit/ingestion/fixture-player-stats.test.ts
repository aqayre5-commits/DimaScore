import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it, vi } from 'vitest';
import type { NormalizedFixturePlayer } from '@/lib/data/types';
import { fixturePlayerStats, players } from '@/lib/db/schema';
import { writeFixturePlayerStats } from '@/lib/ingestion/fixture-player-stats';

type Appearance = NormalizedFixturePlayer['players'][number];
type Stats = Appearance['statistics'][number];

function observation(id: number, name: string, stats: Partial<Stats> = {}): Appearance {
  return {
    player: { id, name, photo: null },
    statistics: [
      {
        rating: '8.0',
        minutes: 90,
        position: 'D',
        captain: false,
        shots: { total: null, on: null },
        goals: { total: null, assists: null },
        passes: { total: null, key: null, accuracy: null },
        tackles: { total: null, blocks: null, interceptions: null },
        duels: { total: null, won: null },
        dribbles: { attempts: null, success: null },
        fouls: { drawn: null, committed: null },
        cards: { yellow: 0, red: 0 },
        penalty: { scored: null, missed: null },
        ...stats,
      },
    ],
  };
}

function group(teamId: number, ...players: Appearance[]): NormalizedFixturePlayer {
  return { team: { id: teamId, name: `Club ${teamId}`, logo: null }, players };
}

function mockDB(known: number[]) {
  const profileValues = vi.fn();
  const statValues = vi.fn();
  const insertProfiles = vi.fn();
  const upsertStats = vi.fn();
  const select = vi.fn(() => ({
    from: () => ({ where: () => Promise.resolve(known.map((id) => ({ id }))) }),
  }));
  const insert = vi.fn((table) =>
    table === players
      ? {
          values: (rows: unknown) => {
            profileValues(rows);
            return { onConflictDoNothing: insertProfiles };
          },
        }
      : {
          values: (rows: unknown) => {
            statValues(rows);
            return { onConflictDoUpdate: upsertStats };
          },
        },
  );
  return {
    db: { select, insert } as unknown as Parameters<typeof writeFixturePlayerStats>[0],
    select,
    insert,
    profileValues,
    statValues,
    insertProfiles,
    upsertStats,
  };
}

describe('fixture player stats writer', () => {
  it('writes only permitted sides and seeds named profiles without updating existing identities', async () => {
    const mock = mockDB([1, 4]);
    const count = await writeFixturePlayerStats(
      mock.db,
      100,
      [
        group(11, observation(1, 'Existing'), observation(2, '  Álvaro García  ')),
        group(12, observation(3, 'Unknown Player'), observation(4, ''), observation(0, 'No ID')),
        group(13, observation(5, 'Wrong club')),
      ],
      [11, 12],
    );
    expect(count).toBe(3);
    expect(mock.insert.mock.calls).toEqual([[players], [fixturePlayerStats]]);
    expect(mock.profileValues).toHaveBeenCalledWith([
      { id: 2, slug: 'alvaro-garcia-2', name: { en: 'Álvaro García' } },
    ]);
    expect(mock.insertProfiles).toHaveBeenCalledWith({ target: players.id });
    expect(mock.statValues).toHaveBeenCalledWith([
      expect.objectContaining({ fixtureId: 100, playerId: 1, teamId: 11 }),
      expect.objectContaining({ fixtureId: 100, playerId: 2, teamId: 11 }),
      expect.objectContaining({ fixtureId: 100, playerId: 4, teamId: 12 }),
    ]);
  });

  it('normalizes provider stats and never erases saved fields with null conflict values', async () => {
    const mock = mockDB([1, 2, 3]);
    const count = await writeFixturePlayerStats(mock.db, 100, [
      group(
        11,
        observation(1, 'Player One', { rating: ' 8.25 ', position: ' d ', minutes: 70 }),
        observation(1, 'Player One', { rating: null, position: ' ', minutes: null }),
        observation(2, 'Player Two', { rating: '10.1', position: null, minutes: -1 }),
        observation(3, 'Player Three', { rating: 'unavailable', minutes: 0 }),
      ),
      group(12, observation(1, 'Player One', { rating: '9.0' })),
      group(13, observation(7, 'Unsupported new identity')),
    ]);
    expect(count).toBe(3);
    expect(mock.insert.mock.calls).toEqual([[fixturePlayerStats]]);
    expect(mock.statValues).toHaveBeenCalledWith([
      expect.objectContaining({
        playerId: 1,
        teamId: 11,
        rating: '8.3',
        position: 'D',
        minutesPlayed: 70,
        stats: expect.objectContaining({ rating: '8.3', minutes: 70, position: 'D' }),
      }),
      expect.objectContaining({ playerId: 2, rating: null, position: null, minutesPlayed: null }),
      expect.objectContaining({ playerId: 3, rating: null, minutesPlayed: 0 }),
    ]);
    const [{ set }] = mock.upsertStats.mock.calls[0];
    const dialect = new PgDialect();
    expect(dialect.sqlToQuery(set.rating).sql).toBe(
      'coalesce(excluded.rating, "fixture_player_stats"."rating")',
    );
    expect(dialect.sqlToQuery(set.minutesPlayed).sql).toBe(
      'coalesce(excluded.minutes_played, "fixture_player_stats"."minutes_played")',
    );
    expect(dialect.sqlToQuery(set.position).sql).toBe(
      'coalesce(excluded.position, "fixture_player_stats"."position")',
    );
    expect(dialect.sqlToQuery(set.captain).sql).toBe(
      'coalesce(excluded.captain, "fixture_player_stats"."captain")',
    );
  });

  it('does not touch the database for an empty or off-fixture feed', async () => {
    const mock = mockDB([]);
    expect(await writeFixturePlayerStats(mock.db, 100, [], [11, 12])).toBe(0);
    expect(
      await writeFixturePlayerStats(
        mock.db,
        100,
        [group(13, observation(1, 'Player One'))],
        [11, 12],
      ),
    ).toBe(0);
    expect(mock.select).not.toHaveBeenCalled();
    expect(mock.insert).not.toHaveBeenCalled();
  });
});
