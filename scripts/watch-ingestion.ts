import { setTimeout } from 'node:timers/promises';

const endpoint = process.env.INGESTION_READINESS_URL;
const secret = process.env.READINESS_SECRET;

async function sample(url: URL, token: string): Promise<string[]> {
  try {
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8_000),
    });
    if (response.status === 401 || response.status === 403) return ['readiness_unauthorized'];
    const result = await response.json();
    if (response.ok && result?.status === 'ready') return [];
    if (response.status === 503 && result?.status === 'not_ready' && Array.isArray(result.alerts)) {
      const alerts = result.alerts.filter(
        (item: unknown): item is string =>
          typeof item === 'string' && /^[a-z][a-z0-9_:-]{1,90}$/.test(item),
      );
      if (alerts.length) return [...new Set<string>(alerts)].sort();
    }
    return ['readiness_unavailable'];
  } catch {
    return ['readiness_unavailable'];
  }
}

async function main() {
  const url = endpoint ? URL.parse(endpoint) : null;
  const loopback = url && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!url || !secret || (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback))) {
    console.error('Set INGESTION_READINESS_URL (HTTPS or loopback HTTP) and READINESS_SECRET');
    process.exitCode = 2;
    return;
  }

  const once = process.argv.includes('--once');
  let previous: string[] = [];
  do {
    const alerts = await sample(url, secret);
    if (alerts.join(',') !== previous.join(',') || once) {
      const event = alerts.length
        ? 'ingestion_alert'
        : previous.length
          ? 'ingestion_recovered'
          : 'ingestion_ready';
      const message = JSON.stringify({ event, alerts, at: new Date().toISOString() });
      if (alerts.length) console.error(message);
      else console.log(message);
    }
    previous = alerts;
    if (!once) await setTimeout(60_000);
  } while (!once);
  if (previous.length) process.exitCode = 1;
}

void main();
