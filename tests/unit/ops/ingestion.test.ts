import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  assessIngestion,
  LIVE_JOB,
  LIVE_SOURCE,
  minute,
  SCHEDULE_HEADER,
  SCHEDULED_SOURCE,
  scheduledJobs,
} from '@/lib/ops/ingestion-policy';
import { cronOutcome, observeCron } from '@/lib/ops/observe-cron';
import { readIngestionReadiness, recordIngestionRun } from '@/lib/ops/ingestion-state';
import { GET as ready } from '@/app/api/ready/route';

vi.mock('@/lib/ops/ingestion-state', () => ({
  recordIngestionRun: vi.fn(),
  readIngestionReadiness: vi.fn(),
}));

const now = Date.parse('2026-11-29T18:00:00Z');
const instant = new Date(now);
const healthy = [
  ...Object.keys(scheduledJobs).map((job) => ({ job, source: SCHEDULED_SOURCE })),
  { job: LIVE_JOB, source: LIVE_SOURCE },
].map((entry) => ({
  ...entry,
  outcome: 'ok' as const,
  completedAt: instant,
  lastSuccessAt: instant,
}));

describe('ingestion readiness', () => {
  it('treats a recent successful idle tick as healthy', () => {
    expect(assessIngestion(healthy, 0, now)).toMatchObject({ status: 'ready', alerts: [] });
  });

  it('rejects a manual run in place of a scheduled job and detects a stopped poller', () => {
    const rows = healthy.map((row) => {
      if (row.job === 'standings') return { ...row, source: 'authenticated-http' };
      if (row.job === LIVE_JOB) {
        return { ...row, completedAt: new Date(now - 4 * minute) };
      }
      return row;
    });
    expect(assessIngestion(rows, 0, now).alerts).toEqual([
      'missed_job:standings',
      'missed_job:live-poller',
    ]);
  });

  it('reports recent failures, stale successes and stuck fixture data independently', () => {
    const rows = healthy.map((row) =>
      row.job === 'fixtures-schedule'
        ? { ...row, outcome: 'partial' as const, lastSuccessAt: new Date(now - 60 * minute) }
        : row,
    );
    expect(assessIngestion(rows, 2, now)).toMatchObject({
      status: 'not_ready',
      staleLiveFixtures: 2,
      alerts: [
        'partial_job:fixtures-schedule',
        'stale_job:fixtures-schedule',
        'stuck_live_fixtures',
      ],
    });
  });
});

describe('cron and readiness routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('CRON_SECRET', 'test-cron');
    vi.stubEnv('READINESS_SECRET', 'test-readiness');
  });

  afterEach(() => vi.unstubAllEnvs());

  it('records a partial response even if HTTP delivery succeeded', async () => {
    const handler = observeCron('standings', async () => Response.json({ ok: true, failed: 1 }));
    const request = new Request('http://localhost/api/cron/standings', {
      headers: { authorization: 'Bearer test-cron', [SCHEDULE_HEADER]: SCHEDULED_SOURCE },
    });
    expect((await handler(request)).status).toBe(200);
    expect(recordIngestionRun).toHaveBeenCalledWith(
      'standings',
      SCHEDULED_SOURCE,
      expect.any(Date),
      'partial',
    );
  });

  it('keeps a healthy finalize-stale no-op and the weekly paginated success valid', () => {
    expect(cronOutcome('finalize-stale', { ok: true, skipped: 3 })).toBe('ok');
    expect(cronOutcome('squads-refresh', { ok: true, nextOffset: 50 })).toBe('ok');
    expect(cronOutcome('fixture-details', { ok: true, results: [{ error: 'test' }] })).toBe(
      'partial',
    );
    expect(cronOutcome('reference-data', { ok: true, rounds: { error: 'test' } })).toBe('partial');
    expect(cronOutcome('squads-refresh', { ok: true, transfers: { failed: 1 } })).toBe('partial');
    expect(cronOutcome('squads-refresh', { ok: true, transfers: { skippedForDeadline: 1 } })).toBe(
      'partial',
    );
  });

  it('rejects unauthorized cron and readiness requests before touching telemetry', async () => {
    const execute = vi.fn();
    const handler = observeCron('standings', execute);
    expect((await handler(new Request('http://localhost/api/cron/standings'))).status).toBe(401);
    expect(
      (
        await ready(
          new Request('http://localhost/api/ready', {
            headers: { authorization: 'Bearer test-cron' },
          }),
        )
      ).status,
    ).toBe(401);
    expect(execute).not.toHaveBeenCalled();
    expect(recordIngestionRun).not.toHaveBeenCalled();
    expect(readIngestionReadiness).not.toHaveBeenCalled();
  });

  it('serves an uncached redacted failure when the database is unavailable', async () => {
    vi.mocked(readIngestionReadiness).mockRejectedValueOnce(new Error('sensitive database detail'));
    const response = await ready(
      new Request('http://localhost/api/ready', {
        headers: { authorization: 'Bearer test-readiness' },
      }),
    );
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toEqual({
      status: 'not_ready',
      alerts: ['ingestion_database_unavailable'],
    });
  });
});
