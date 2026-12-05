import { PgDialect } from 'drizzle-orm/pg-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/cron/fixture-details/route';
import { db } from '@/lib/db/client';
import { syncMissingPremierLeagueRatings } from '@/lib/ingestion/premier-league-ratings';

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  getFixturePlayers: vi.fn(),
  getFixturesMissingDetails: vi.fn(),
  getPenFixturesMissingShootout: vi.fn(),
  getScoredFixturesMissingEvents: vi.fn(),
  recordIngestionRun: vi.fn(),
  syncFixtureDetailsBatch: vi.fn(),
  writeFixturePlayerStats: vi.fn(),
}));

const provider = { getFixturePlayers: mocks.getFixturePlayers };
const dialect = new PgDialect();
const fixture = { id: '11', home_team_id: '1', away_team_id: '2' };
const anotherFixture = { id: '12', home_team_id: '3', away_team_id: '4' };

vi.mock('@/lib/db/client', () => ({ db: { execute: mocks.execute } }));
vi.mock('@/lib/data', () => ({
  getDataProvider: () => ({ getFixturePlayers: mocks.getFixturePlayers }),
}));
vi.mock('@/lib/ops/ingestion-state', () => ({
  recordIngestionRun: mocks.recordIngestionRun,
}));
vi.mock('@/lib/ingestion/fixture-details', () => ({
  getFixturesMissingDetails: mocks.getFixturesMissingDetails,
  getPenFixturesMissingShootout: mocks.getPenFixturesMissingShootout,
  getScoredFixturesMissingEvents: mocks.getScoredFixturesMissingEvents,
  syncFixtureDetailsBatch: mocks.syncFixtureDetailsBatch,
}));
vi.mock('@/lib/ingestion/fixture-player-stats', () => ({
  writeFixturePlayerStats: mocks.writeFixturePlayerStats,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.execute.mockResolvedValue({ rows: [] });
  mocks.getFixturesMissingDetails.mockResolvedValue([]);
  mocks.getPenFixturesMissingShootout.mockResolvedValue([]);
  mocks.getScoredFixturesMissingEvents.mockResolvedValue([]);
  mocks.getFixturePlayers.mockResolvedValue([]);
  mocks.writeFixturePlayerStats.mockResolvedValue(0);
  vi.stubEnv('CRON_SECRET', 'fixture-details-test-secret');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function callCron() {
  return GET(
    new Request('http://localhost/api/cron/fixture-details', {
      headers: { authorization: 'Bearer fixture-details-test-secret' },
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
    expect(mocks.getFixturePlayers).not.toHaveBeenCalled();
  });

  it('rechecks coverage after writing and keeps a partially rated fixture pending', async () => {
    mocks.execute
      .mockResolvedValueOnce({ rows: [fixture, anotherFixture] })
      .mockResolvedValueOnce({ rows: [anotherFixture] });
    mocks.writeFixturePlayerStats.mockResolvedValueOnce(24).mockResolvedValueOnce(10);

    await expect(syncMissingPremierLeagueRatings(provider, db)).resolves.toEqual({
      checked: 2,
      recovered: 1,
      pending: 1,
      playerStats: 34,
      failed: 0,
    });

    expect(mocks.getFixturePlayers.mock.calls).toEqual([[{ fixture: 11 }], [{ fixture: 12 }]]);
    expect(mocks.writeFixturePlayerStats).toHaveBeenCalledWith(db, 11, [], [1, 2]);
    expect(mocks.writeFixturePlayerStats).toHaveBeenCalledWith(db, 12, [], [3, 4]);
    expect(dialect.sqlToQuery(mocks.execute.mock.calls[1][0]).params).toEqual([11, 12]);
  });

  it('keeps provider failures and empty feeds eligible while processing the other fixtures', async () => {
    mocks.execute.mockResolvedValue({ rows: [fixture, anotherFixture] });
    mocks.getFixturePlayers.mockRejectedValueOnce(new Error('provider busy'));

    await expect(syncMissingPremierLeagueRatings(provider, db)).resolves.toEqual({
      checked: 2,
      recovered: 0,
      pending: 2,
      playerStats: 0,
      failed: 1,
    });
    expect(mocks.writeFixturePlayerStats.mock.calls).toEqual([[db, 12, [], [3, 4]]]);
  });
});

describe('fixture details cron ratings recovery', () => {
  it('checks ratings coverage after ordinary fixture details and avoids another player request if filled', async () => {
    mocks.getFixturesMissingDetails.mockResolvedValue([11]);
    const results = [{ fixtureId: 11, events: 2, lineups: 2, statistics: 2, playerStats: 24 }];
    mocks.syncFixtureDetailsBatch.mockResolvedValue(results);

    const response = await callCron();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, processed: 1, results, failed: 0 });
    expect(mocks.syncFixtureDetailsBatch).toHaveBeenCalledBefore(mocks.execute);
    expect(mocks.getFixturePlayers).not.toHaveBeenCalled();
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

  it('runs a ratings sweep even when the regular batch fails', async () => {
    mocks.getFixturesMissingDetails.mockResolvedValue([11]);
    mocks.syncFixtureDetailsBatch.mockRejectedValue(new Error('detail batch failed'));
    mocks.execute.mockResolvedValue({ rows: [anotherFixture] });

    expect((await callCron()).status).toBe(500);
    expect(mocks.getFixturePlayers).toHaveBeenCalledWith({ fixture: 12 });
  });

  it('reports a ratings provider error as partial without failing ordinary processing', async () => {
    mocks.execute.mockResolvedValue({ rows: [fixture] });
    mocks.getFixturePlayers.mockRejectedValue(new Error('provider busy'));

    const response = await callCron();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ok: true,
      processed: 0,
      failed: 1,
      ratings: { checked: 1, pending: 1 },
    });
    expect(mocks.recordIngestionRun).toHaveBeenCalledWith(
      'fixture-details',
      'authenticated-http',
      expect.any(Date),
      'partial',
    );
  });
});
