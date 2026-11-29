import { verifyBearerSecret } from '@/lib/cron/auth';
import { readIngestionReadiness } from '@/lib/ops/ingestion-state';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  if (!verifyBearerSecret(request, process.env.READINESS_SECRET)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers });
  }

  try {
    const report = await readIngestionReadiness();
    return Response.json(report, { status: report.status === 'ready' ? 200 : 503, headers });
  } catch {
    return Response.json(
      { status: 'not_ready', alerts: ['ingestion_database_unavailable'] },
      { status: 503, headers },
    );
  }
}
