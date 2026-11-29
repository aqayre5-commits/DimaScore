ALTER TABLE fixtures
  ADD COLUMN live_revision integer NOT NULL DEFAULT 0,
  ADD COLUMN score_revision integer NOT NULL DEFAULT 0,
  ADD COLUMN events_revision integer NOT NULL DEFAULT 0,
  ADD COLUMN events_observed_at timestamptz,
  ADD COLUMN standing_home_played integer,
  ADD COLUMN standing_away_played integer;
