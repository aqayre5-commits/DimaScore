CREATE TABLE "ingestion_heartbeats" (
  "job" text NOT NULL,
  "source" text NOT NULL,
  "started_at" timestamp with time zone NOT NULL,
  "completed_at" timestamp with time zone NOT NULL,
  "last_success_at" timestamp with time zone,
  "outcome" text NOT NULL CONSTRAINT "ingestion_heartbeats_outcome_check" CHECK ("outcome" IN ('ok', 'partial', 'failed')),
  PRIMARY KEY ("job", "source")
);
