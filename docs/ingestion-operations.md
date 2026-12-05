# Ingestion readiness

## Ownership

- The Cloudflare web Worker, `dimascore`, dispatches the ingestion jobs registered for the hosted UTC triggers. The registry is [ingestion-policy.ts](../src/lib/ops/ingestion-policy.ts) and the dispatcher is [cf/worker.ts](../cf/worker.ts). Commit `9ebcece` removed the Vercel schedules. The checked-in [Cloudflare preview config](../wrangler.jsonc) has an empty cron list. Confirm the hosted Cron Triggers and recent scheduled-run logs in the Cloudflare dashboard before rollout.
- The [Node live poller](../workers/live-poller/src/index.ts) owns fast live fixture writes in the checked-in architecture. It polls every 15 seconds with tracked live fixtures and every 60 seconds when idle. The Railway deployment record for the audited release succeeded. Confirm its running command and replica count in Railway before rollout. The repository also has Fly packaging for the Node poller.
- The standalone [Cloudflare poller configuration](../workers/poller-cf/wrangler.jsonc) declares read-only shadow mode. Its one-minute cron keeps its alarm armed. Verify the hosted mode and writer count before rollout. A different deployed mode would require an explicit ownership decision.
- Transfers and rounds are part of squads refresh and reference data respectively. Their manual API routes and targeted squads are outside the scheduled registry. The weekly squad job has an existing batch limit. Its heartbeat covers the scheduled batch.

## Signals

`GET /api/ready` uses a separate bearer secret, `READINESS_SECRET`, and returns a private, uncached response. HTTP 200 means the current checks passed. HTTP 503 includes alert codes for missing receipts, stale last successes, failed or partial runs, stale running fixtures, or an unavailable database. HTTP 401 means the credential was rejected. Keep the public liveness endpoint, `/api/health`, for the existing upstream reachability check.

The Node heartbeat budget is 3 minutes. The budgets for the scheduled jobs are 35 minutes for 15-minute jobs, 50 minutes for 30-minute jobs, 26 hours for daily jobs and 8 days for the weekly job. Running fixtures in the first half, second half or extra time, or with a generic live status, are flagged if their stored update is older than 10 minutes. Half-time, extra-time breaks, shoot-outs and interruptions are outside that clock check. A successful idle poll with zero tracked fixtures still records a heartbeat. Readiness measures completed attempts and locally stored timestamps. Provider coverage and client delivery need separate verification.

Cloudflare strips the scheduler marker from incoming HTTP requests and attaches it to internal scheduled requests. Manual calls still require `CRON_SECRET` and record a separate receipt. The scheduled-source check assumes the Cloudflare Worker is the public ingress for these jobs. Restrict any other cron origin to trusted operators.

## Rollout and alerting

1. Verify the production cron expressions and single live writer in the hosting consoles. Schedule `fixture-ratings` at `8,23,38,53 * * * *` in UTC so its provider batch runs between the regular fixture and standings jobs.
2. Apply `0012_ingestion_heartbeats.sql` to the target database before enabling readiness monitoring. The web Worker and Node writer need write access to the same heartbeat table. The preview read-only setting cannot produce receipts.
3. Provide `READINESS_SECRET` to the web application and the independent monitor through their secret stores. Point the monitor's `INGESTION_READINESS_URL` to the web application's `/api/ready`. Deploy the instrumented jobs and verify receipts from their normal schedule. A new table starts empty, so readiness remains unavailable until each owner completes its first successful run.
4. Run `pnpm run ops:watch-ingestion` under supervision on a separate runtime from the scheduler and writer. It checks every minute and emits structured `ingestion_alert` and `ingestion_recovered` events when the alert set changes. Configure the existing monitoring service to forward those events and monitor the watcher process itself. For a one-shot pass/fail probe use `pnpm run ops:watch-ingestion --once`. Exit codes are 0 for ready, 1 for a probe alert and 2 for invalid monitor configuration.
5. For a missed job, inspect the scheduled trigger and its execution logs or the Node process and its restart history. For partial or stale data, check provider and database errors and compare fixture update timestamps against the feed. Confirm the next successful receipt, a 200 readiness response and a recovery event.

For an application rollback, pause the watcher, roll back the app and Node poller, and leave the additive heartbeat table in place. Earlier binaries do not need it. Resume the watcher once the instrumented owners are processing jobs again.
