import { verifyCronSecret } from '@/lib/cron/auth';
import { SCHEDULE_HEADER, SCHEDULED_SOURCE, type ScheduledJob } from './ingestion-policy';
import { recordIngestionRun } from './ingestion-state';

function hasError(value: unknown): boolean {
  return !!value && typeof value === 'object' && 'error' in value;
}

export function cronOutcome(job: ScheduledJob, body: Record<string, unknown>) {
  if (body.ok !== true) return 'failed';
  const transfers =
    body.transfers && typeof body.transfers === 'object'
      ? (body.transfers as Record<string, unknown>)
      : null;
  if (
    Number(body.failed ?? 0) > 0 ||
    (job === 'fixtures-schedule' && Number(body.skipped ?? 0) > 0) ||
    Number(body.notFound ?? 0) > 0 ||
    (Array.isArray(body.errors) && body.errors.length > 0) ||
    (Array.isArray(body.results) && body.results.some(hasError)) ||
    hasError(body.rounds) ||
    hasError(transfers) ||
    (transfers &&
      (transfers.skipped === true ||
        Number(transfers.failed ?? 0) > 0 ||
        Number(transfers.skippedForDeadline ?? 0) > 0))
  ) {
    return 'partial';
  }
  return 'ok';
}

export function observeCron(job: ScheduledJob, execute: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    if (!verifyCronSecret(request)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const source =
      request.headers.get(SCHEDULE_HEADER) === SCHEDULED_SOURCE
        ? SCHEDULED_SOURCE
        : 'authenticated-http';
    const startedAt = new Date();
    let outcome: 'ok' | 'partial' | 'failed' = 'failed';
    try {
      const response = await execute(request);
      if (response.ok) {
        const body = await response
          .clone()
          .json()
          .catch(() => null);
        if (body && typeof body === 'object') outcome = cronOutcome(job, body);
      }
      return response;
    } finally {
      await recordIngestionRun(job, source, startedAt, outcome);
    }
  };
}
