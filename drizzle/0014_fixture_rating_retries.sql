CREATE TABLE "fixture_rating_retries" (
  "fixture_id" bigint PRIMARY KEY CONSTRAINT "fixture_rating_retries_fixture_id_fixtures_id_fk"
    REFERENCES "fixtures" ("id") ON DELETE CASCADE,
  "attempted_at" timestamp with time zone NOT NULL
);
