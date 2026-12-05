import { PgDialect } from 'drizzle-orm/pg-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/cron/fixture-ratings/route';
import { ApiFootballError } from '@/lib/data/errors';
import type { NormalizedFixturePlayer } from '@/lib/data/types';
import { db } from '@/lib/db/client';
import { syncMissingPremierLeagueRatings } from '@/lib/ingestion/premier-league-ratings';

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  getFixturePlayers: vi.fn(),
  getFixturesWithDetails: vi.fn(),
  recordIngestionRun: vi.fn(),
  writeFixturePlayerStats: vi.fn(),
}));

const provider = {
  getFixturePlayers: mocks.getFixturePlayers,
  getFixturesWithDetails: mocks.getFixturesWithDetails,
};
const dialect = new PgDialect();
const claimedAt = '2026-12-05 15:53:00.000123+00';
const fixture = { id: '11', home_team_id: '1', away_team_id: '2', claimed_at: claimedAt };
const anotherFixture = { id: '12', home_team_id: '3', away_team_id: '4', claimed_at: claimedAt };

function ratedTeam(teamId: number): NormalizedFixturePlayer {
  return {
    team: { id: teamId, name: 'Test team', logo: null },
    players: [
      {
        player: { id: teamId * 100, name: 'Test player', photo: null },
        statistics: [
          { rating: '7.3' } as NormalizedFixturePlayer['players'][number]['statistics'][number],
        ],
      },
    ],
  };
}

vi.mock('@/lib/db/client', () => ({ db: { execute: mocks.execute } }));
vi.mock('@/lib/data', () => ({ getDataProvider: () => provider }));
vi.mock('@/lib/ops/ingestion-state', () => ({
  recordIngestionRun: mocks.recordIngestionRun,
}));
vi.mock('@/lib/ingestion/fixture-player-stats', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/ingestion/fixture-player-stats')>()),
  writeFixturePlayerStats: mocks.writeFixturePlayerStats,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.execute.mockResolvedValue({ rows: [] });
  mocks.getFixturesWithDetails.mockResolvedValue([]);
  mocks.getFixturePlayers.mockResolvedValue([]);
  mocks.writeFixturePlayerStats.mockResolvedValue(0);
  vi.stubEnv('CRON_SECRET', 'fixture-ratings-test-secret');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function callCron() {
  return GET(
    new Request('http://localhost/api/cron/fixture-ratings', {
      headers: { authorization: 'Bearer fixture-ratings-test-secret' },
    }),
  );
}

describe('Premier League ratings sweep', () => {
  it('selects a limited set of recent scored PL fixtures by both clubs’ persisted ratings', async () => {
    await expect(syncMissingPremierLeagueRatings(provider, db)).resolves.toMatchObject({
      checked: 0,
      failed: 0,
    });
    const query = dialect.sqlToQuery(mocks.execute.mock.calls[0][0]);
    expect(query.params).toEqual([39, 8, 2, 10]);
    expect(query.sql).toContain("f.status_code = 'FT'");
    expect(query.sql).toContain("INTERVAL '48 hours'");
    expect(query.sql).toContain("INTERVAL '14 days'");
    expect(query.sql).toContain("INTERVAL '30 minutes'");
    expect(query.sql).toContain("INTERVAL '24 hours'");
    expect(query.sql).toContain('COALESCE(f.home_score_ft, f.home_score) IS NOT NULL');
    expect(query.sql).toContain('COALESCE(f.away_score_ft, f.away_score) IS NOT NULL');
    expect(query.sql).toContain('COUNT(DISTINCT fps.team_id)');
    expect(query.sql).toContain('fps.team_id IN (f.home_team_id, f.away_team_id)');
    expect(query.sql).toContain('fps.rating > 0 AND fps.rating <= 10');
    expect(query.sql).toContain('PARTITION BY recent ORDER BY attempted_at NULLS FIRST');
    expect(query.sql).toContain('ORDER BY reserved DESC, recent DESC, rank');
    expect(query.sql).toContain('INSERT INTO fixture_rating_retries');
    expect(query.sql).toContain('ON CONFLICT (fixture_id) DO UPDATE');
    expect(query.sql).toContain(
      "fixture_rating_retries.attempted_at <= NOW() - INTERVAL '15 minutes'",
    );
    expect(query.sql).not.toContain('details_synced_at');
    expect(mocks.getFixturesWithDetails).not.toHaveBeenCalled();
    expect(mocks.getFixturePlayers).not.toHaveBeenCalled();
  });

  it('fetches a single batch and rechecks that both clubs have saved ratings', async () => {
    const complete = [ratedTeam(1), ratedTeam(2)];
    const partial = [ratedTeam(3)];
    mocks.execute
      .mockResolvedValueOnce({ rows: [fixture, anotherFixture] })
      .mockResolvedValueOnce({ rows: [anotherFixture] });
    mocks.getFixturesWithDetails.mockResolvedValue([
      { id: 11, players: complete },
      { id: 12, players: partial },
    ]);
    mocks.writeFixturePlayerStats.mockResolvedValueOnce(24).mockResolvedValueOnce(10);

    await expect(syncMissingPremierLeagueRatings(provider, db)).resolves.toEqual({
      checked: 2,
      recovered: 1,
      pending: 1,
      playerStats: 34,
      failed: 0,
    });

    expect(mocks.getFixturesWithDetails.mock.calls).toEqual([[{ ids: [11, 12] }]]);
    expect(mocks.getFixturePlayers.mock.calls).toEqual([[{ fixture: 12 }]]);
    expect(mocks.writeFixturePlayerStats).toHaveBeenCalledWith(db, 11, complete, [1, 2]);
    expect(mocks.writeFixturePlayerStats).toHaveBeenCalledWith(db, 12, partial, [3, 4]);
    expect(dialect.sqlToQuery(mocks.execute.mock.calls[1][0]).params).toEqual([11, 12]);
  });

  it('stops after a rate-limited batch and releases only this run’s claims', async () => {
    mocks.execute.mockResolvedValue({ rows: [fixture, anotherFixture] });
    mocks.getFixturesWithDetails.mockRejectedValue(new ApiFootballError('Provider busy', 429));

    await expect(syncMissingPremierLeagueRatings(provider, db)).rejects.toMatchObject({
      statusCode: 429,
    });
    expect(mocks.getFixturePlayers).not.toHaveBeenCalled();
    expect(mocks.writeFixturePlayerStats).not.toHaveBeenCalled();
    const release = dialect.sqlToQuery(mocks.execute.mock.calls[1][0]);
    expect(release.params).toEqual([11, claimedAt, 12, claimedAt]);
    expect(release.sql).toContain('retry.attempted_at = claim.attempted_at');
  });

  it('caps direct retries at one and preserves batched data if that retry fails', async () => {
    const home = [ratedTeam(1)];
    const away = [ratedTeam(4)];
    mocks.execute.mockResolvedValue({ rows: [fixture, anotherFixture] });
    mocks.getFixturesWithDetails.mockResolvedValue([
      { id: 11, players: home },
      { id: 12, players: away },
    ]);
    mocks.getFixturePlayers.mockRejectedValue(new ApiFootballError('Provider busy', 429));

    await expect(syncMissingPremierLeagueRatings(provider, db)).resolves.toMatchObject({
      checked: 2,
      pending: 2,
      failed: 1,
    });
    expect(mocks.getFixturePlayers.mock.calls).toEqual([[{ fixture: 11 }]]);
    expect(mocks.writeFixturePlayerStats.mock.calls).toEqual([
      [db, 11, home, [1, 2]],
      [db, 12, away, [3, 4]],
    ]);
  });
});

describe('fixture ratings cron', () => {
  it('checks supported editions and final cup match statuses', async () => {
    const response = await callCron();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, checked: 0, failed: 0 });
    const query = dialect.sqlToQuery(mocks.execute.mock.calls[0][0]);
    expect(query.sql).toContain(
      "coverage.statistics_players = true AND c.type IN ('League', 'Cup')",
    );
    expect(query.sql).toContain("f.status_code IN ('FT', 'AET', 'PEN')");
    expect(query.params).toContain(2);
    expect(query.params).not.toContain(36);
    expect(query.sql).toContain('coverage.season = f.season_year');
    expect(query.params.at(-1)).toBe(10);
  });

  it('records a partial receipt when the individual fallback is rate limited', async () => {
    mocks.execute.mockResolvedValue({ rows: [fixture] });
    mocks.getFixturePlayers.mockRejectedValue(new ApiFootballError('Provider busy', 429));

    const response = await callCron();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      checked: 1,
      pending: 1,
      failed: 1,
    });
    expect(mocks.recordIngestionRun).toHaveBeenCalledWith(
      'fixture-ratings',
      'authenticated-http',
      expect.any(Date),
      'partial',
    );
  });
});
